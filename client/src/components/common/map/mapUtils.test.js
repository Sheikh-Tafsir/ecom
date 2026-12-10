import {afterEach, describe, expect, it, vi} from "vitest";
import {
    calculateDistanceKm,
    createPinIcon,
    fetchSuggestedRoute,
    formatDistanceAndEta,
    formatManeuver,
    formatRouteSummary,
    getGoogleMapsDirectionsUrl,
    interpolateCoords,
} from "./mapUtils";

describe("mapUtils", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("calculates Haversine distance accurately", () => {
        const dhanmondi = {lat: 23.7461, lng: 90.3742};
        const banani = {lat: 23.7937, lng: 90.4066};

        const km = calculateDistanceKm(dhanmondi, banani);
        expect(km).toBeGreaterThan(5);
        expect(km).toBeLessThan(7);

        expect(calculateDistanceKm(null, banani)).toBeNull();
    });

    it("formats distance, ETA, and route summaries cleanly", () => {
        expect(formatDistanceAndEta(0.42)).toBe("420 m away (~1 min)");
        expect(formatDistanceAndEta(2.5)).toBe("2.5 km away (~6 min)");
        expect(formatDistanceAndEta(null)).toBeNull();
        expect(formatRouteSummary(4.2, 72)).toBe("4.2 km route (~1h 12m)");
    });

    it("interpolates coordinates cleanly for simulation", () => {
        const mid = interpolateCoords({lat: 23.7, lng: 90.3}, {lat: 23.8, lng: 90.4}, 0.5);
        expect(mid).toEqual({lat: 23.75, lng: 90.35});
    });

    it("converts OSRM road route GeoJSON coordinates and maneuver cleanly", async () => {
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                routes: [
                    {
                        distance: 3450,
                        duration: 540,
                        geometry: {
                            coordinates: [
                                [90.3742, 23.7461],
                                [90.381, 23.76],
                                [90.4066, 23.7937],
                            ],
                        },
                        legs: [
                            {
                                steps: [
                                    {maneuver: {type: "depart"}, name: "Satmasjid Road"},
                                    {maneuver: {type: "turn", modifier: "right"}, name: "Mirpur Road"},
                                ],
                            },
                        ],
                    },
                ],
            }),
        });
        vi.stubGlobal("fetch", fetchMock);

        const result = await fetchSuggestedRoute(
            {lat: 23.7461, lng: 90.3742},
            {lat: 23.7937, lng: 90.4066}
        );

        expect(result.source).toBe("osrm");
        expect(result.coordinates).toEqual([
            [23.7461, 90.3742],
            [23.76, 90.381],
            [23.7937, 90.4066],
        ]);
        expect(result.distanceKm).toBeCloseTo(3.45, 2);
        expect(result.durationMinutes).toBe(9);
        expect(result.nextStep).toBe("Turn right onto Mirpur Road");
    });

    it("falls back to direct line when OSRM fails or is offline", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network error")));

        const result = await fetchSuggestedRoute(
            {lat: 23.7461, lng: 90.3742},
            {lat: 23.7937, lng: 90.4066}
        );

        expect(result.source).toBe("direct");
        expect(result.coordinates).toEqual([
            [23.7461, 90.3742],
            [23.7937, 90.4066],
        ]);
        expect(result.distanceKm).toBeGreaterThan(5);
        expect(formatManeuver({maneuver: {type: "arrive"}})).toBe("Arrive at destination");
        expect(getGoogleMapsDirectionsUrl({lat: 23.7, lng: 90.3}, {lat: 23.8, lng: 90.4})).toContain(
            "https://www.google.com/maps/dir/?api=1&origin=23.7%2C90.3&destination=23.8%2C90.4&travelmode=transit"
        );
        expect(getGoogleMapsDirectionsUrl({lat: 23.7, lng: 90.3}, {lat: 23.8, lng: 90.4}, "cycle")).toContain(
            "travelmode=bicycling"
        );
        expect(getGoogleMapsDirectionsUrl({lat: 23.7, lng: 90.3}, {lat: 23.8, lng: 90.4}, "walking")).toContain(
            "travelmode=walking"
        );
    });

    it("selects fastest alternative route and queries profile-specific OSRM endpoint for bus, cycle, and walking", async () => {
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                routes: [
                    {
                        distance: 5200,
                        duration: 1800,
                        geometry: {coordinates: [[90.37, 23.74], [90.41, 23.81]]},
                        legs: [{steps: [{maneuver: {type: "depart"}, name: "Long Road"}]}],
                    },
                    {
                        distance: 4100,
                        duration: 900,
                        geometry: {coordinates: [[90.37, 23.74], [90.39, 23.78], [90.41, 23.81]]},
                        legs: [{steps: [{maneuver: {type: "turn", modifier: "left"}, name: "Cycle Path"}]}],
                    },
                ],
            }),
        });
        vi.stubGlobal("fetch", fetchMock);

        const cycleRoute = await fetchSuggestedRoute(
            {lat: 23.74, lng: 90.37},
            {lat: 23.81, lng: 90.41},
            {mode: "cycle"}
        );
        expect(fetchMock.mock.calls[0][0]).toContain("https://routing.openstreetmap.de/routed-bike/route/v1/driving/");
        expect(fetchMock.mock.calls[0][0]).toContain("alternatives=true");
        expect(cycleRoute.mode).toBe("cycle");
        expect(cycleRoute.durationMinutes).toBe(15);
        expect(cycleRoute.nextStep).toBe("Turn left onto Cycle Path");
        expect(cycleRoute.alternativesCount).toBe(2);

        await fetchSuggestedRoute({lat: 23.74, lng: 90.37}, {lat: 23.81, lng: 90.41}, {mode: "walking"});
        expect(fetchMock.mock.calls[1][0]).toContain("https://routing.openstreetmap.de/routed-foot/route/v1/driving/");
    });

    it("escapes HTML in pin labels and sanitizes unsafe colors in createPinIcon", () => {
        const icon = createPinIcon({
            label: '<svg onload="alert(1)">Rider</svg>',
            color: 'red;background:url(x)',
        });
        expect(icon.options.html).not.toContain("<svg");
        expect(icon.options.html).toContain("&lt;svg onload=&quot;alert(1)&quot;&gt;Rider&lt;/svg&gt;");
        expect(icon.options.html).toContain("background:#2563eb");
    });
});
