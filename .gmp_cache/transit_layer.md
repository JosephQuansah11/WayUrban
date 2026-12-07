# Add a Transit Layer to a Map

The Maps JavaScript API allows you to display the public transit network of a
city on your map using the
[`TransitLayer`](https://developers.google.com/maps/documentation/javascript/reference/map#TransitLayer)
object.

## Overview

When the Transit Layer is enabled and the map is centered on a city that
supports [transit information](https://developers.google.com/maps/coverage), the
map displays major transit lines as thick, colored lines. The color of each line
is set based on information from the transit line operator. Enabling the Transit
Layer also alters the style of the base map to better emphasize transit routes.

## Prerequisites

-   **Add a customizable, interactive map to a web page or mobile app**: You
    must have the Maps JavaScript API loaded and a map container element
    (`<gmp-map>` or `<div id="map">`) configured on your page.

## Implementation Workflow

1.  **Import the `maps` library**: Use `google.maps.importLibrary('maps')` to
    load `TransitLayer` (and `Map` if instantiating programmatically).
2.  **Obtain the map instance**:
    -   If using the `<gmp-map>` Web Component, access the underlying
        `google.maps.Map` instance via `mapElement.innerMap`.
    -   If using a `<div>` container, instantiate a `new Map(...)`.
3.  **Instantiate `TransitLayer`**: Create a new instance using
    `new TransitLayer()`.
4.  **Attach the layer to the map**: Call `transitLayer.setMap(map)` to render
    the transit network on the map.

--------------------------------------------------------------------------------

## Code Examples

### Option 1: Using the `<gmp-map>` Web Component

Include the `<gmp-map>` element in your HTML with the required attribution
attribute:

```html
<gmp-map
  center="51.501904,-0.115871"
  zoom="13"
  map-id="DEMO_MAP_ID"
  internal-usage-attribution-ids="gmp_git_agentskills_v1"
  style="height: 400px; width: 100%;"
></gmp-map>
```

#### TypeScript

```typescript
async function init(): Promise<void> {
    const { TransitLayer } = await google.maps.importLibrary('maps') as google.maps.MapsLibrary;

    const mapElement =
        document.querySelector<google.maps.MapElement>('gmp-map')!;
    const innerMap = mapElement.innerMap;

    const transitLayer = new TransitLayer();

    transitLayer.setMap(innerMap);
}

void init();
```

#### JavaScript

```javascript
async function init() {
    const { TransitLayer } = await google.maps.importLibrary('maps');

    const mapElement = document.querySelector('gmp-map');
    const innerMap = mapElement.innerMap;

    const transitLayer = new TransitLayer();

    transitLayer.setMap(innerMap);
}

void init();
```

--------------------------------------------------------------------------------

### Option 2: Using a Programmatic `google.maps.Map` Instance

Adapted from the official
[layer-transit sample](https://github.com/googlemaps/js-samples/blob/HEAD/samples/layer-transit/index.ts?utm_campaign=gmp_git_agentskills_v1),
the following pattern initializes a map inside a standard `<div id="map"></div>`
container and applies the `TransitLayer`.

#### TypeScript

```typescript
async function initMap(): Promise<void> {
  const { Map, TransitLayer } = await google.maps.importLibrary("maps") as google.maps.MapsLibrary;

  const map = new Map(
    document.getElementById("map") as HTMLElement,
    {
      zoom: 13,
      center: { lat: 51.501904, lng: -0.115871 }, // London, UK
      internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
    }
  );

  const transitLayer = new TransitLayer();
  transitLayer.setMap(map);
}

void initMap();
```

#### JavaScript

```javascript
async function initMap() {
  const { Map, TransitLayer } = await google.maps.importLibrary("maps");

  const map = new Map(document.getElementById("map"), {
    zoom: 13,
    center: { lat: 51.501904, lng: -0.115871 }, // London, UK
    internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
  });

  const transitLayer = new TransitLayer();
  transitLayer.setMap(map);
}

void initMap();
```

--------------------------------------------------------------------------------

## Lifecycle Management: Toggling or Removing the Layer

To remove the `TransitLayer` from the map (or toggle it off), call
`setMap(null)` on the `transitLayer` instance:

```typescript
function toggleTransitLayer(
  transitLayer: google.maps.TransitLayer,
  map: google.maps.Map
): void {
  // If getMap() returns a map instance, hide the layer by passing null; otherwise attach it.
  transitLayer.setMap(transitLayer.getMap() ? null : map);
}
```

## Notes & Resources

-   **Regional Coverage**: Transit layers are available in
    [select regions](https://developers.google.com/maps/coverage).
-   **Public Transit Agencies**: If you oversee public transportation for your
    city and want your data included, visit the
    [Google Transit Partner Program](https://maps.google.com/help/maps/mapcontent/transit/).
-   **TypeScript Guide**: Read the official guide on
    [using TypeScript and Google Maps](https://developers.google.com/maps/documentation/javascript/using-typescript).
