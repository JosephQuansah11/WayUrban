# Add a Bicycling Layer to a Map

The Maps JavaScript API allows you to add bicycle route information to your maps
using the `BicyclingLayer` object.

## Overview

The `BicyclingLayer` renders a layer of bike paths, suggested bike routes, and
other overlays specific to bicycling usage on top of a given map. Additionally,
enabling the layer alters the style of the base map itself to emphasize streets
supporting bicycle routes and de-emphasize streets inappropriate for bicycles.

### Route Legend

When the `BicyclingLayer` is enabled on a map in a
[supported region](https://developers.google.com/maps/coverage), routes are
color-coded as follows:

*   **Dark green routes**: Dedicated bicycle routes (trails or paths closed to
    motor vehicles).
*   **Light green routes**: Streets with dedicated "bike lanes."
*   **Dashed green routes**: Streets or paths otherwise recommended for bicycle
    usage.

## Prerequisites

*   **Initialized Map**: You must have a customizable, interactive map added to
    your web page (either via the `<gmp-map>` web component or
    `google.maps.Map`).

--------------------------------------------------------------------------------

## Implementation

To add a bicycling layer to your map:

1.  Load the `maps` library using `google.maps.importLibrary('maps')` to access
    the `BicyclingLayer` class.
2.  Instantiate a new `BicyclingLayer` object.
3.  Attach the layer to your map instance by calling `bikeLayer.setMap(map)`.

### Option 1: Using the `<gmp-map>` Web Component

When using the `<gmp-map>` web component, attach the `BicyclingLayer` to the
element's `innerMap` property.

#### HTML

```html
<gmp-map
  center="42.3726399,-71.1096528"
  zoom="14"
  map-id="DEMO_MAP_ID"
  internal-usage-attribution-ids="gmp_git_agentskills_v1"
  style="height: 400px; width: 100%;"
></gmp-map>
```

#### TypeScript

```typescript
async function init(): Promise<void> {
  const { BicyclingLayer } = await google.maps.importLibrary('maps') as google.maps.MapsLibrary;

  const mapElement = document.querySelector<google.maps.MapElement>('gmp-map')!;
  const innerMap = mapElement.innerMap;

  const bikeLayer = new BicyclingLayer();

  bikeLayer.setMap(innerMap);
}

void init();
```

#### JavaScript

```javascript
async function init() {
  const { BicyclingLayer } = await google.maps.importLibrary('maps');

  const mapElement = document.querySelector('gmp-map');
  const innerMap = mapElement.innerMap;

  const bikeLayer = new BicyclingLayer();

  bikeLayer.setMap(innerMap);
}

void init();
```

--------------------------------------------------------------------------------

### Option 2: Using `google.maps.Map`

If you instantiate your map programmatically on a `<div>` container using
`google.maps.Map`, pass the `map` instance directly to `bikeLayer.setMap(map)`.

*Source:
[samples/layer-bicycling/index.ts](https://github.com/googlemaps/js-samples/blob/HEAD/samples/layer-bicycling/index.ts?utm_campaign=gmp_git_agentskills_v1)*

#### HTML

```html
<div id="map" style="height: 400px; width: 100%;"></div>
```

#### TypeScript

```typescript
async function initMap(): Promise<void> {
  const { Map, BicyclingLayer } = await google.maps.importLibrary("maps") as google.maps.MapsLibrary;

  const map = new Map(
    document.getElementById("map") as HTMLElement,
    {
      zoom: 14,
      center: { lat: 42.3726399, lng: -71.1096528 },
      internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
    }
  );

  const bikeLayer = new BicyclingLayer();

  bikeLayer.setMap(map);
}

void initMap();
```

#### JavaScript

```javascript
async function initMap() {
  const { Map, BicyclingLayer } = await google.maps.importLibrary("maps");

  const map = new Map(document.getElementById("map"), {
    zoom: 14,
    center: { lat: 42.3726399, lng: -71.1096528 },
    internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
  });

  const bikeLayer = new BicyclingLayer();

  bikeLayer.setMap(map);
}

void initMap();
```

--------------------------------------------------------------------------------

## Lifecycle Management: Removing or Toggling the Layer

To remove the `BicyclingLayer` from the map, call `setMap(null)`. You can check
whether the layer is currently active using `getMap()` to build a toggle
function:

```typescript
function toggleBicyclingLayer(
  bikeLayer: google.maps.BicyclingLayer,
  map: google.maps.Map
): void {
  bikeLayer.setMap(bikeLayer.getMap() ? null : map);
}
```
