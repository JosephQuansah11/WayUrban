# Specify how traffic data is used in a route request

## Overview

When calculating routes or route matrices using the Routes Library in the Maps
JavaScript API (`Route.computeRoutes()` or `RouteMatrix.computeRouteMatrix()`),
you can specify how live and historical traffic conditions should be factored
into the route calculation and travel duration estimates.

## Prerequisites

-   The **Routes API** must be enabled in your Google Cloud project.
-   You must load the `routes` library using
    `google.maps.importLibrary("routes")`.
-   You must have a valid routing request configured (either
    `ComputeRoutesRequest` or `ComputeRouteMatrixRequest`).

--------------------------------------------------------------------------------

## Traffic Configuration Parameters

### 1. Routing Preference (`routingPreference`)

The `routingPreference` property specifies how the Routes API calculates the
route and whether it considers live traffic conditions. Import
`RoutingPreference` from the `routes` library or pass the corresponding string
constant.

Value                     | Description
:------------------------ | :----------
`'TRAFFIC_UNAWARE'`       | **(Default)** Calculates routes without considering live traffic conditions. Returns the fastest route based on static road network data and speed limits. Best for general planning where latency and cost are prioritized over live traffic accuracy.
`'TRAFFIC_AWARE'`         | Calculates routes taking live traffic conditions into account. Optimizes the route to avoid heavy traffic while balancing performance.
`'TRAFFIC_AWARE_OPTIMAL'` | Calculates routes taking live traffic conditions into account without applying performance approximations. Produces the most accurate traffic-aware route at the expense of slightly higher latency.

> **Note:** `TRAFFIC_AWARE` and `TRAFFIC_AWARE_OPTIMAL` are only supported when
> `travelMode` is set to `'DRIVING'` (or `'TWO_WHEELER'`). Requests using these
> preferences are billed at a higher rate than `TRAFFIC_UNAWARE` requests.

### 2. Traffic Model (`trafficModel`)

When requesting a route with a future `departureTime` and a traffic-aware
`routingPreference`, you can specify a `trafficModel` to control the assumptions
used when predicting duration in traffic:

Value           | Description
:-------------- | :----------
`'BEST_GUESS'`  | **(Default)** Indicates that the returned duration should be the best estimate of travel time given what is known about both historical traffic conditions and live traffic. Live traffic becomes more important the closer the `departureTime` is to now.
`'PESSIMISTIC'` | Indicates that the returned duration should be longer than the actual travel time on most days, though occasional days with particularly bad traffic conditions may exceed this value.
`'OPTIMISTIC'`  | Indicates that the returned duration should be shorter than the actual travel time on most days, though occasional days with particularly good traffic conditions may be faster than this value.

### 3. Departure Time (`departureTime`)

To predict traffic for a future trip, provide a `Date` object in the
`departureTime` field.

-   If omitted, `departureTime` defaults to the current time when using
    `TRAFFIC_AWARE` or `TRAFFIC_AWARE_OPTIMAL`.
-   If set, `departureTime` **must** be set to the current time or a time in the
    future. It cannot be in the past.

--------------------------------------------------------------------------------

## Implementation Workflows

### Example 1: Traffic-Aware Route Calculation (`Route.computeRoutes`)

This example demonstrates how to calculate a driving route that accounts for
live and predicted traffic conditions, render the route on a map, and compare
the traffic-adjusted duration against the static (unaware) duration.

```typescript
async function initTrafficAwareRoute(): Promise<void> {
  // 1. Import required libraries
  const { Map } = await google.maps.importLibrary("maps") as google.maps.MapsLibrary;
  const { Route, RoutingPreference, TrafficModel } = await google.maps.importLibrary("routes") as google.maps.RoutesLibrary;

  // 2. Initialize the map
  const map = new Map(document.getElementById("map") as HTMLElement, {
    center: { lat: 34.0522, lng: -118.2437 }, // Los Angeles, CA
    zoom: 12,
    mapId: "DEMO_MAP_ID",
    internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
  });

  // Optional: Add a visual TrafficLayer to the map for context
  // Source pattern: https://github.com/googlemaps/js-samples/blob/HEAD/samples/layer-traffic/index.ts?utm_campaign=gmp_git_agentskills_v1
  const trafficLayer = new google.maps.TrafficLayer();
  trafficLayer.setMap(map);

  // Set departure time to 15 minutes in the future
  const futureDeparture = new Date(Date.now() + 15 * 60 * 1000);

  // 3. Configure the ComputeRoutesRequest with traffic parameters
  const request: google.maps.routes.ComputeRoutesRequest = {
    origin: "Santa Monica Pier, CA",
    destination: "Crypto.com Arena, Los Angeles, CA",
    travelMode: "DRIVING",
    // Specify how traffic data is used
    routingPreference: RoutingPreference.TRAFFIC_AWARE_OPTIMAL,
    trafficModel: TrafficModel.BEST_GUESS,
    departureTime: futureDeparture,
    // Request both traffic-aware durationMillis and staticDurationMillis
    fields: ["path", "viewport", "durationMillis", "staticDurationMillis", "distanceMeters"],
    internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
  };

  try {
    // 4. Compute the route
    const { routes } = await Route.computeRoutes(request);

    if (routes && routes.length > 0) {
      const route = routes[0];

      // Compare durations
      const trafficMinutes = Math.round((route.durationMillis ?? 0) / 60000);
      const staticMinutes = Math.round((route.staticDurationMillis ?? 0) / 60000);
      console.log(`Estimated duration in traffic: ${trafficMinutes} mins`);
      console.log(`Estimated duration without traffic: ${staticMinutes} mins`);

      // Render the route polyline on the map
      const polylines = route.createPolylines();
      polylines.forEach((polyline) => polyline.setMap(map));

      // Adjust map viewport to fit the route
      if (route.viewport) {
        map.fitBounds(route.viewport);
      }
    }
  } catch (error) {
    console.error("Failed to compute traffic-aware route:", error);
  }
}

initTrafficAwareRoute();
```

### Example 2: Traffic-Aware Route Matrix (`RouteMatrix.computeRouteMatrix`)

You can also apply `routingPreference` and `departureTime` when computing travel
times across multiple origins and destinations using `RouteMatrix`.

```typescript
async function computeTrafficRouteMatrix(): Promise<void> {
  const { RouteMatrix, RoutingPreference } = await google.maps.importLibrary("routes") as google.maps.RoutesLibrary;

  const request: google.maps.routes.ComputeRouteMatrixRequest = {
    origins: [
      "San Francisco, CA",
      "Oakland, CA",
    ],
    destinations: [
      "San Jose, CA",
      "Palo Alto, CA",
    ],
    travelMode: "DRIVING",
    routingPreference: RoutingPreference.TRAFFIC_AWARE,
    departureTime: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes from now
    fields: ["durationMillis", "staticDurationMillis", "distanceMeters", "condition"],
    internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
  };

  try {
    const { matrix } = await RouteMatrix.computeRouteMatrix(request);

    for (const row of matrix.rows) {
      for (const item of row.items) {
        if (item.condition === "ROUTE_EXISTS") {
          console.log(
            `Distance: ${item.distanceMeters}m | ` +
            `Traffic Duration: ${Math.round((item.durationMillis ?? 0) / 60000)}m | ` +
            `Static Duration: ${Math.round((item.staticDurationMillis ?? 0) / 60000)}m`
          );
        }
      }
    }
  } catch (error) {
    console.error("Failed to compute route matrix:", error);
  }
}
```

--------------------------------------------------------------------------------

## Common Pitfalls & Best Practices

1.  **Incompatible Travel Modes**: Setting `routingPreference` to
    `TRAFFIC_AWARE` or `TRAFFIC_AWARE_OPTIMAL` when `travelMode` is `'WALKING'`,
    `'BICYCLING'`, or `'TRANSIT'` will result in an invalid argument error. Only
    use traffic-aware preferences with `'DRIVING'` (or `'TWO_WHEELER'`).
2.  **Departure Time in the Past**: If you pass a `departureTime`, ensure the
    timestamp is not in the past by the time the request reaches Google's
    servers. If you want immediate departure, either omit `departureTime` or add
    a small buffer (e.g., `new Date(Date.now() + 60000)`).
3.  **Requesting Both Durations in the Field Mask**:
    -   `durationMillis` returns the travel time **including** predicted traffic
        delays (when a traffic-aware `routingPreference` is used).
    -   `staticDurationMillis` returns the travel time **without** traffic
        delays.
    -   Include both in your `fields` array if you want to display traffic delay
        comparisons (e.g., "+12 mins delay due to traffic").
