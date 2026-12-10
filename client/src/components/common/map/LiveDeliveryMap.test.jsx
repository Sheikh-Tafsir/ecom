import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {render, screen, fireEvent, waitFor} from "@testing-library/react";

const {mockFetchSuggestedRoute, mockMapRemove, mockPolylineAddTo, mockPolylineRemove} = vi.hoisted(() => ({
    mockFetchSuggestedRoute: vi.fn(),
    mockMapRemove: vi.fn(),
    mockPolylineAddTo: vi.fn(),
    mockPolylineRemove: vi.fn(),
}));

vi.mock("leaflet", () => {
    const createMarker = () => ({
        addTo() {
            return this;
        },
        setLatLng() {
            return this;
        },
        setIcon() {
            return this;
        },
        remove: vi.fn(),
    });
    const createPolyline = () => ({
        addTo() {
            mockPolylineAddTo();
            return this;
        },
        setLatLngs() {},
        setStyle() {},
        remove: mockPolylineRemove,
    });
    const L = {
        divIcon: (opts) => opts,
        map: () => ({
            remove: mockMapRemove,
            fitBounds: vi.fn(),
            setView: vi.fn(),
        }),
        tileLayer: () => ({addTo: vi.fn()}),
        marker: createMarker,
        polyline: createPolyline,
    };
    return {default: L};
});

vi.mock("./mapUtils", async () => {
    const actual = await vi.importActual("./mapUtils");
    return {
        ...actual,
        fetchSuggestedRoute: mockFetchSuggestedRoute,
    };
});

import LiveDeliveryMap from "./LiveDeliveryMap";

describe("LiveDeliveryMap travel modes and fallback destination routing", () => {
    beforeEach(() => {
        mockFetchSuggestedRoute.mockReset();
        mockFetchSuggestedRoute.mockImplementation(async (_origin, _dest, {mode}) => ({
            coordinates: [
                [23.81, 90.41],
                [23.75, 90.37],
            ],
            distanceKm: 6.4,
            durationMinutes: mode === "walking" ? 72 : mode === "cycle" ? 26 : 16,
            nextStep: "Head south along Mirpur Road",
            source: "osrm",
            mode,
            alternativesCount: 2,
        }));
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it("routes between customer and courier even without a checkout pin and switches Bus, Cycle, and Walking modes", async () => {
        render(
            <LiveDeliveryMap
                order={{
                    id: "order-1",
                    status: "Shipped",
                    deliveryLat: null,
                    deliveryLng: null,
                }}
                courierLocation={{lat: 23.8103, lng: 90.4125, deliveryManName: "Kamrul Courier"}}
                myPosition={{lat: 23.7461, lng: 90.3742}}
                isLocating={false}
                userIsDelivery={false}
                isRealtimeConnected={true}
            />
        );

        await waitFor(() => {
            expect(mockFetchSuggestedRoute).toHaveBeenCalledWith(
                {lat: 23.8103, lng: 90.4125},
                {lat: 23.7461, lng: 90.3742},
                expect.objectContaining({mode: "bus"})
            );
        });

        expect(await screen.findByText("Best Bus Route")).toBeInTheDocument();
        expect(screen.getAllByText(/6\.4 km route \(~16 min\)/).length).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole("button", {name: /cycle/i}));
        await waitFor(() => {
            expect(mockFetchSuggestedRoute).toHaveBeenCalledWith(
                {lat: 23.8103, lng: 90.4125},
                {lat: 23.7461, lng: 90.3742},
                expect.objectContaining({mode: "cycle"})
            );
        });
        expect(await screen.findByText("Best Cycle Route")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", {name: /walking/i}));
        await waitFor(() => {
            expect(mockFetchSuggestedRoute).toHaveBeenCalledWith(
                {lat: 23.8103, lng: 90.4125},
                {lat: 23.7461, lng: 90.3742},
                expect.objectContaining({mode: "walking"})
            );
        });
        expect(await screen.findByText("Best Walking Route")).toBeInTheDocument();
    });

    it("does not display previous mode distance/ETA while a newly selected travel mode route is still loading", async () => {
        let resolveCycle;
        mockFetchSuggestedRoute.mockImplementation((_origin, _dest, {mode}) => {
            if (mode === "cycle") {
                return new Promise((resolve) => {
                    resolveCycle = resolve;
                });
            }
            return Promise.resolve({
                coordinates: [[23.81, 90.41], [23.75, 90.37]],
                distanceKm: 6.4,
                durationMinutes: 16,
                nextStep: "Head south along Mirpur Road",
                source: "osrm",
                mode: "bus",
            });
        });

        render(
            <LiveDeliveryMap
                order={{id: "order-2", status: "Shipped", deliveryLat: 23.7461, deliveryLng: 90.3742}}
                courierLocation={{lat: 23.8103, lng: 90.4125, deliveryManName: "Kamrul Courier"}}
                myPosition={{lat: 23.7461, lng: 90.3742}}
                isLocating={false}
                userIsDelivery={false}
                isRealtimeConnected={true}
            />
        );

        expect(await screen.findByText("Best Bus Route")).toBeInTheDocument();
        expect(screen.getAllByText(/6\.4 km route \(~16 min\)/).length).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole("button", {name: /cycle/i}));
        expect(await screen.findByText("Finding Best Cycle Route...")).toBeInTheDocument();
        expect(screen.queryByText(/6\.4 km route \(~16 min\)/)).not.toBeInTheDocument();

        resolveCycle({
            coordinates: [[23.81, 90.41], [23.75, 90.37]],
            distanceKm: 5.8,
            durationMinutes: 24,
            nextStep: "Take bike lane",
            source: "osrm",
            mode: "cycle",
        });

        expect(await screen.findByText("Best Cycle Route")).toBeInTheDocument();
        expect(screen.getAllByText(/5\.8 km route \(~24 min\)/).length).toBeGreaterThan(0);
    });
});
