import {useCallback, useEffect, useRef, useState} from 'react';

export interface AuthUser {
  id: string;
  googleSub: string;
  email: string;
  name: string;
  picture: string | null;
  createdAt: string;
  lastLoginAt: string;
}

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (options: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      width?: number;
    }
  ) => void;
  disableAutoSelect: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export function useGoogleAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isNewUser, setIsNewUser] = useState(false);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim()
  );
  const [gisReady, setGisReady] = useState(false);
  const initializedClientIdRef = useRef<string | null>(null);

  const handleCredentialResponse = useCallback(
    async (response: GoogleCredentialResponse) => {
      if (!response.credential) {
        setError('Google did not return a sign-in credential.');
        return;
      }
      setSigningIn(true);
      setError(null);
      try {
        const res = await fetch('/api/auth/google', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          credentials: 'include',
          body: JSON.stringify({credential: response.credential}),
        });
        const data = (await res.json()) as {
          user?: AuthUser;
          isNewUser?: boolean;
          error?: string;
        };
        if (!res.ok || !data.user) {
          throw new Error(data.error || 'Google sign-in failed.');
        }
        setUser(data.user);
        setIsNewUser(Boolean(data.isNewUser));
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : 'Unable to sign in with Google.'
        );
      } finally {
        setSigningIn(false);
      }
    },
    []
  );

  // Load current session and server auth config
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [meRes, cfgRes] = await Promise.all([
          fetch('/api/auth/me', {credentials: 'include'}),
          fetch('/api/auth/config', {credentials: 'include'}),
        ]);
        if (!active) return;
        if (meRes.ok) {
          const meData = (await meRes.json()) as {user?: AuthUser | null};
          setUser(meData.user ?? null);
        }
        if (cfgRes.ok) {
          const cfgData = (await cfgRes.json()) as {
            googleClientId?: string | null;
          };
          if (cfgData.googleClientId) {
            setGoogleClientId((prev) => prev || cfgData.googleClientId || '');
          }
        }
      } catch {
        // Non-fatal: user remains signed out
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Load Google Identity Services script and initialize when client ID is present
  useEffect(() => {
    if (!googleClientId) {
      setGisReady(false);
      return;
    }

    const initGis = () => {
      const idApi = window.google?.accounts?.id;
      if (!idApi) return;
      if (initializedClientIdRef.current !== googleClientId) {
        idApi.initialize({
          client_id: googleClientId,
          callback: handleCredentialResponse,
        });
        initializedClientIdRef.current = googleClientId;
      }
      setGisReady(true);
    };

    if (window.google?.accounts?.id) {
      initGis();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', initGis);
      return () => existing.removeEventListener('load', initGis);
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = initGis;
    script.onerror = () => {
      setError('Failed to load Google Sign-In script.');
    };
    document.head.appendChild(script);

    return () => {
      script.onload = null;
    };
  }, [googleClientId, handleCredentialResponse]);

  const renderGoogleButton = useCallback(
    (container: HTMLElement | null, isDark?: boolean) => {
      if (!container || !gisReady || !window.google?.accounts?.id) return;
      container.innerHTML = '';
      window.google.accounts.id.renderButton(container, {
        type: 'standard',
        theme: isDark ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 300,
      });
    },
    [gisReady]
  );

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      window.google?.accounts?.id?.disableAutoSelect();
    } finally {
      setUser(null);
      setIsNewUser(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    user,
    isNewUser,
    loading,
    signingIn,
    error,
    googleClientId,
    gisReady,
    renderGoogleButton,
    signOut,
    clearError,
  };
}
