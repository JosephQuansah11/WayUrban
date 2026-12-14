import {Tensor, VitsModel} from '@huggingface/transformers';

export const MMS_TWI_MODEL_ID = 'onnx-community/mms-tts-aka-ONNX';
const SAMPLE_RATE = 16000;
const MAX_TTS_TEXT_CHARS = 800;
const MAX_CACHE_ENTRIES = 40;

/** Exact character-to-ID vocabulary from onnx-community/mms-tts-aka-ONNX/vocab.json. */
const AKAN_VOCAB: Record<string, number> = {
  ' ': 8,
  "'": 5,
  '-': 3,
  '2': 23,
  '3': 7,
  _: 6,
  a: 0,
  b: 29,
  d: 28,
  e: 24,
  f: 15,
  g: 17,
  h: 20,
  i: 26,
  k: 19,
  l: 21,
  m: 10,
  n: 4,
  o: 16,
  p: 9,
  r: 25,
  s: 22,
  t: 2,
  u: 18,
  w: 12,
  y: 13,
  á: 11,
  ɔ: 27,
  ɛ: 14,
  'ʼ': 1,
};

const TWI_UNITS = [
  'hwee',
  'baako',
  'mmienu',
  'mmiɛnsa',
  'ɛnan',
  'enum',
  'nsia',
  'nson',
  'nwɔtwe',
  'nkron',
];

const TWI_COMPOUND_UNITS = [
  '',
  'baako',
  'mmienu',
  'mmiɛnsa',
  'nan',
  'num',
  'nsia',
  'nson',
  'nwɔtwe',
  'nkron',
];

const TWI_TENS: Record<number, string> = {
  2: 'aduonu',
  3: 'aduasa',
  4: 'aduanan',
  5: 'aduonum',
  6: 'aduosia',
  7: 'aduɔson',
  8: 'aduɔwɔtwe',
  9: 'aduɔkron',
};

let modelPromise: Promise<VitsModel> | null = null;
let modelLoaded = false;
const audioCache = new Map<string, Buffer>();

export function isMmsTwiModelLoaded(): boolean {
  return modelLoaded;
}

async function getMmsTwiModel(): Promise<VitsModel> {
  if (!modelPromise) {
    modelPromise = VitsModel.from_pretrained(MMS_TWI_MODEL_ID, {
      dtype: 'fp32',
    })
      .then((model) => {
        modelLoaded = true;
        return model;
      })
      .catch((err) => {
        modelPromise = null;
        modelLoaded = false;
        throw err;
      });
  }
  return modelPromise;
}

/** Converts an integer (0-999) into spoken Asante Twi words. */
export function numberToAsanteTwi(n: number): string {
  if (!Number.isFinite(n) || n < 0) return 'hwee';
  const val = Math.floor(n);
  if (val < 10) return TWI_UNITS[val];
  if (val === 10) return 'edu';
  if (val < 20) return `du${TWI_COMPOUND_UNITS[val - 10]}`;
  if (val < 100) {
    const tens = Math.floor(val / 10);
    const unit = val % 10;
    const tensWord = TWI_TENS[tens] ?? 'edu';
    return unit === 0 ? tensWord : `${tensWord} ${TWI_COMPOUND_UNITS[unit]}`;
  }
  if (val < 1000) {
    const hundreds = Math.floor(val / 100);
    const rem = val % 100;
    const hundredWord =
      hundreds === 1 ? 'ɔha' : `aha ${TWI_COMPOUND_UNITS[hundreds]}`;
    return rem === 0 ? hundredWord : `${hundredWord} ne ${numberToAsanteTwi(rem)}`;
  }
  return String(val)
    .split('')
    .map((d) => TWI_UNITS[Number(d)] ?? '')
    .join(' ');
}

function normalizeForeignWordForAkan(word: string): string {
  return word
    .toLowerCase()
    .replace(/[àáâä]/g, 'a')
    .replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i')
    .replace(/[òóôö]/g, 'o')
    .replace(/[ùúûü]/g, 'u')
    .replace(/ç/g, 's')
    .replace(/ñ/g, 'ny')
    .replace(/c(?=[eiyɛ])/g, 's')
    .replace(/c/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/q/g, 'k')
    .replace(/j/g, 'gy')
    .replace(/v/g, 'f')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's');
}

/**
 * Normalizes mixed Asante Twi + Belgian stop names into characters present
 * in the MMS-TTS Akan vocabulary (`vocab.json`).
 */
export function normalizeTextForMmsAkan(input: string): string {
  const withSpokenTimes = input.replace(
    /\b(\d{1,2}):(\d{2})\b/g,
    (_m, hh: string, mm: string) => {
      const h = Number(hh);
      const m = Number(mm);
      const hTw = numberToAsanteTwi(h);
      return m === 0
        ? `nnɔn ${hTw}`
        : `nnɔn ${hTw} ne simma ${numberToAsanteTwi(m)}`;
    }
  );

  const withSpokenNumbers = withSpokenTimes.replace(/\b\d+\b/g, (num) =>
    numberToAsanteTwi(Number(num))
  );

  const mapped = normalizeForeignWordForAkan(withSpokenNumbers);

  let out = '';
  for (const ch of mapped) {
    if (ch === '2' || ch === '3') {
      out += numberToAsanteTwi(Number(ch));
    } else if (ch in AKAN_VOCAB) {
      out += ch;
    } else if (/\s/.test(ch)) {
      out += ' ';
    }
  }

  return out.replace(/\s+/g, ' ').trim();
}

function encodeIdsWithBlanks(normalizedText: string): number[] {
  // VitsTokenizer uses add_blank=true (interspersing pad_token_id=0).
  const ids: number[] = [0];
  for (const ch of normalizedText) {
    const id = AKAN_VOCAB[ch];
    if (id !== undefined) {
      ids.push(id, 0);
    }
  }
  return ids;
}

function encodeWavPcm16(samples: Float32Array, sampleRate: number): Buffer {
  const byteLength = samples.length * 2;
  const buf = Buffer.allocUnsafe(44 + byteLength);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + byteLength, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  buf.writeUInt16LE(2, 32); // Block align
  buf.writeUInt16LE(16, 34); // Bits per sample
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(byteLength, 40);

  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const pcm = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    buf.writeInt16LE(pcm, 44 + i * 2);
  }

  return buf;
}

function splitSentences(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?;])\s+|\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text.trim()];
}

export async function synthesizeAsanteTwiWav(rawText: string): Promise<Buffer> {
  const trimmed = rawText.trim().slice(0, MAX_TTS_TEXT_CHARS);
  if (!trimmed) {
    throw new Error('Announcement text is empty.');
  }

  const cached = audioCache.get(trimmed);
  if (cached) {
    return cached;
  }

  const model = await getMmsTwiModel();
  const sentences = splitSentences(trimmed);
  const pauseSamples = Math.floor(SAMPLE_RATE * 0.18);
  const chunks: Float32Array[] = [];

  for (const sentence of sentences) {
    const normalized = normalizeTextForMmsAkan(sentence);
    if (!normalized) continue;

    const ids = encodeIdsWithBlanks(normalized);
    if (ids.length <= 1) continue;

    const inputIds = new Tensor(
      'int64',
      BigInt64Array.from(ids, (v) => BigInt(v)),
      [1, ids.length]
    );
    const attentionMask = new Tensor(
      'int64',
      BigInt64Array.from(ids, () => 1n),
      [1, ids.length]
    );

    const output = (await model({
      input_ids: inputIds,
      attention_mask: attentionMask,
    })) as {waveform: Tensor};

    const data = output.waveform.data as Float32Array;
    if (data.length > 0) {
      chunks.push(data);
    }
  }

  if (chunks.length === 0) {
    throw new Error('Could not synthesize speech from the provided text.');
  }

  const totalLength =
    chunks.reduce((sum, c) => sum + c.length, 0) +
    Math.max(0, chunks.length - 1) * pauseSamples;
  const merged = new Float32Array(totalLength);
  let offset = 0;
  chunks.forEach((chunk, idx) => {
    merged.set(chunk, offset);
    offset += chunk.length;
    if (idx < chunks.length - 1) {
      offset += pauseSamples;
    }
  });

  const wav = encodeWavPcm16(merged, SAMPLE_RATE);

  if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(trimmed, wav);

  return wav;
}
