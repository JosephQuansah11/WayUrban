# Specify Shorter Distance or Alternative Routing for a Routes Request

This capability sub-workflow guides you through configuring
`Route.computeRoutes()` in the Maps JavaScript API Routes library to request
alternative routes or explicitly return the shortest-distance route alongside
the default fastest route.

## Prerequisites

-   **Any of the routing request capabilities**: You must already have a basic
    `Route.computeRoutes()` request and a Google Maps instance initialized.
-   Ensure the `routes` library is loaded using
    `google.maps.importLibrary('routes')`.

--------------------------------------------------------------------------------

## Overview

By default, `Route.computeRoutes()` calculates the single most efficient route
based on travel time (`DEFAULT_BEST`). You can modify this behavior in your
`ComputeRoutesRequest` using two primary properties:

1.  **Alternative Routes (`computeAlternativeRoutes`)**: A boolean flag (`true`
    / `false`) that returns up to three alternative routes in addition to the
    default best route.
2.  **Shorter Distance Routing (`extraComputations` /
    `requestedReferenceRoutes`)**: Allows you to explicitly request a
    `SHORTER_DISTANCE` reference route so you can compare the shortest physical
    path against the fastest time-based path.

> **Note for European Economic Area (EEA) developers**: If your billing address
> is in the European Economic Area, effective on 8 July 2025, the
> [Google Maps Platform EEA Terms of Service](https://cloud.google.com/terms/maps-platform/eea)
> will apply to your use of the Services. Functionality varies by region.
> [Learn more](https://developers.google.com/maps/comms/eea/faq).

--------------------------------------------------------------------------------

## Step-by-Step Implementation

### 1. Import the Routes Library

Load the `routes` library dynamically to access the `Route` class.

```javascript
const { Route } = await google.maps.importLibrary('routes');
```

### 2. Configure the Request Options

In your `ComputeRoutesRequest` object:

-   Set `computeAlternativeRoutes: true` to receive multiple route candidates.
-   Include `'routes.routeLabels'` in the `fields` array so you can identify
    which route is the `DEFAULT_BEST`, `DEFAULT_BEST_ALTERNATE`, or
    `SHORTER_DISTANCE`.
-   Always include `internalUsageAttributionIds: ['gmp_git_agentskills_v1']` in
    the request.

```javascript
const request = {
  origin: { lat: 43.65, lng: -79.38 },
  destination: { lat: 43.69, lng: -79.42 },
  travelMode: 'DRIVING',
  computeAlternativeRoutes: true,
  fields: ['path', 'distanceMeters', 'durationMillis', 'routeLabels'],
  internalUsageAttributionIds: ['gmp_git_agentskills_v1'],
};
```

### 3. Execute the Request and Render Routes

Call `Route.computeRoutes(request)` and iterate over the returned `routes`
array. Render alternative routes first so the primary optimal route
(`routes[0]`) is drawn on top.

```javascript
const { Map } = await google.maps.importLibrary('maps');
const { Route } = await google.maps.importLibrary('routes');

const map = new Map(document.getElementById('map'), {
  center: { lat: 43.67, lng: -79.40 },
  zoom: 12,
  mapId: 'DEMO_MAP_ID',
  internalUsageAttributionIds: ['gmp_git_agentskills_v1'],
});

const request = {
  origin: { lat: 43.65, lng: -79.38 },
  destination: { lat: 43.69, lng: -79.42 },
  travelMode: 'DRIVING',
  computeAlternativeRoutes: true,
  fields: ['path', 'distanceMeters', 'durationMillis', 'routeLabels', 'viewport'],
  internalUsageAttributionIds: ['gmp_git_agentskills_v1'],
};

const { routes } = await Route.computeRoutes(request);

if (routes && routes.length > 0) {
  // Fit map to the primary route's viewport
  if (routes[0].viewport) {
    map.fitBounds(routes[0].viewport);
  }

  // Render routes in reverse order so the primary route (index 0) is drawn on top
  [...routes].reverse().forEach((route, revIndex) => {
    const isPrimary = revIndex === routes.length - 1;

    route.createPolylines().forEach((polyline) => {
      polyline.setOptions({
        map,
        strokeColor: isPrimary ? '#4285F4' : '#9AA0A6',
        strokeWeight: isPrimary ? 6 : 4,
        zIndex: isPrimary ? 2 : 1,
      });
    });
  });
}
```

--------------------------------------------------------------------------------

## Using 3D Routes and Custom Elements

If you are rendering routes in a 3D Map (`Map3D` or `<gmp-map-3d>`), you can
either use the declarative `<gmp-route-3d>` web component or programmatically
fetch routes using `Route.computeRoutes()` and attach `<gmp-polyline-3d>`
elements.

### Declarative 3D Route Web Component

When using `<gmp-route-3d>`, ensure you configure the
`internal-usage-attribution-ids` attribute on both `<gmp-map-3d>` and
`<gmp-route-3d>`:

```html
<gmp-map-3d
  center="43.67,-79.4,100"
  range="12000"
  tilt="60"
  internal-usage-attribution-ids="gmp_git_agentskills_v1">
  <gmp-route-3d
    origin="43.65,-79.38"
    destination="43.69,-79.42"
    travel-mode="DRIVING"
    routing-preference="TRAFFIC_AWARE"
    internal-usage-attribution-ids="gmp_git_agentskills_v1">
  </gmp-route-3d>
</gmp-map-3d>
```

### Programmatic 3D Polylines with Alternative Routes

Based on verified patterns from
[examples/map-3d-routes/src/app.tsx](https://github.com/visgl/react-google-maps/blob/HEAD/examples/map-3d-routes/src/app.tsx?utm_campaign=gmp_git_agentskills_v1),
you can compute multiple routes with `Route.computeRoutes()` and append
`<gmp-polyline-3d>` elements to your 3D map container:

```javascript
const { Route } = await google.maps.importLibrary('routes');
await google.maps.importLibrary('maps3d');

const map3dElement = document.querySelector('gmp-map-3d');

const response = await Route.computeRoutes({
  origin: { lat: 43.65, lng: -79.38 },
  destination: { lat: 43.69, lng: -79.42 },
  travelMode: 'DRIVING',
  computeAlternativeRoutes: true,
  fields: ['path', 'routeLabels'],
  internalUsageAttributionIds: ['gmp_git_agentskills_v1'],
});

const polylines = [];

response.routes?.forEach((route, index) => {
  const isPrimary = index === 0;
  const polyline = document.createElement('gmp-polyline-3d');
  polyline.path = route.path;
  polyline.strokeColor = isPrimary ? '#b903adff' : '#888888cc';
  polyline.strokeWidth = isPrimary ? 6 : 4;
  polyline.altitudeMode = 'RELATIVE_TO_GROUND';

  map3dElement.appendChild(polyline);
  polylines.push(polyline);
});

// Cleanup function when removing routes
function clear3DRoutes() {
  polylines.forEach((polyline) => {
    if (polyline.parentNode) {
      polyline.parentNode.removeChild(polyline);
    }
  });
}
```

--------------------------------------------------------------------------------

## REST / Custom Fetch Fallback Pattern

If your architecture uses a custom REST wrapper around the Routes API v2
endpoint (`https://routes.googleapis.com/directions/v2:computeRoutes`)—similar
to
[examples/routes-api/src/routes-api.ts](https://github.com/visgl/react-google-maps/blob/HEAD/examples/routes-api/src/routes-api.ts?utm_campaign=gmp_git_agentskills_v1)
and
[examples/routes-api/src/app.tsx](https://github.com/visgl/react-google-maps/blob/HEAD/examples/routes-api/src/app.tsx?utm_campaign=gmp_git_agentskills_v1)—you
can pass `computeAlternativeRoutes: true` and `requestedReferenceRoutes:
['SHORTER_DISTANCE']` directly in the POST body:

```typescript
const fields = [
  'routes.viewport',
  'routes.legs',
  'routes.distanceMeters',
  'routes.duration',
  'routes.routeLabels',
  'routes.polyline.encodedPolyline'
];

const ROUTES_API_ENDPOINT =
  'https://routes.googleapis.com/directions/v2:computeRoutes';

export async function computeRoutesWithAlternatives(
  apiKey: string,
  from: google.maps.LatLngLiteral,
  to: google.maps.LatLngLiteral
) {
  const routeRequest = {
    origin: {
      location: { latLng: { latitude: from.lat, longitude: from.lng } },
    },
    destination: {
      location: { latLng: { latitude: to.lat, longitude: to.lng } },
    },
    travelMode: 'DRIVE',
    computeAlternativeRoutes: true,
    requestedReferenceRoutes: ['SHORTER_DISTANCE'],
    units: 'METRIC',
  };

  const url = new URL(ROUTES_API_ENDPOINT);
  url.searchParams.set('fields', fields.join(','));

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
    },
    body: JSON.stringify(routeRequest),
  });

  if (!response.ok) {
    throw new Error(
      `Request failed with status: ${response.status} - ${response.statusText}`
    );
  }

  return await response.json();
}
```

--------------------------------------------------------------------------------

## Best Practices & Production Idioms

1.  **Request Caching & Transient Error Retries**: As demonstrated in
    [src/place_building_blocks/place_distance_label/directions_controller.ts](https://github.com/googlemaps/extended-component-library/blob/HEAD/src/place_building_blocks/place_distance_label/directions_controller.ts?utm_campaign=gmp_git_agentskills_v1)
    and
    [src/utils/request_cache.ts](https://github.com/googlemaps/extended-component-library/blob/HEAD/src/utils/request_cache.ts?utm_campaign=gmp_git_agentskills_v1),
    cache serialized route requests in an LRU cache to avoid redundant network
    calls when users toggle between alternative routes or travel modes. Never
    evict or automatically retry failed promises on quota (`RESOURCE_EXHAUSTED`
    / `429` / `OVER_QUERY_LIMIT`), permission (`PERMISSION_DENIED` / `403`), or
    client (`INVALID_ARGUMENT` / `400`) errors; latch the failed request key
    until inputs change or an explicit user retry, and evict failed cache
    entries only for transient 5xx server errors (`UNAVAILABLE`,
    `DEADLINE_EXCEEDED`, or legacy `UNKNOWN_ERROR`) outside reactive `useEffect`
    hooks.
2.  **Lifecycle & Polyline Cleanup**: Always clean up `google.maps.Polyline`
    instances (`polyline.setMap(null)`) or remove `<gmp-polyline-3d>` DOM nodes
    (`polyline.parentNode.removeChild(polyline)`) before rendering a new set of
    routes or unmounting components, as shown in
    [examples/routes-api/src/components/polyline.tsx](https://github.com/visgl/react-google-maps/blob/HEAD/examples/routes-api/src/components/polyline.tsx?utm_campaign=gmp_git_agentskills_v1)
    and
    [examples/map-3d-routes/src/app.tsx](https://github.com/visgl/react-google-maps/blob/HEAD/examples/map-3d-routes/src/app.tsx?utm_campaign=gmp_git_agentskills_v1).
3.  **Field Masking**: Always specify the exact `fields` you need (e.g.,
    `['path', 'distanceMeters', 'durationMillis', 'routeLabels']`) rather than
    `['*']` in production to minimize payload size, latency, and billing tier
    costs.

--------------------------------------------------------------------------------

## Reference Links

-   [Route class overview](https://developers.google.com/maps/documentation/javascript/routes/route-class-overview)
-   [Migrate to the new `Route` class](https://developers.google.com/maps/documentation/javascript/routes/routes-js-migration)
-   [Get started with the Routes Library](https://developers.google.com/maps/documentation/javascript/routes/start)
