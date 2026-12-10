import {useEffect, useRef, useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {Crosshair, Loader2, MapPin, Trash2} from "lucide-react";

import {Button} from "@/components/ui/button";
import {cn} from "@/lib/utils";
import {
    createPinIcon,
    DEFAULT_MAP_CENTER,
    OSM_ATTRIBUTION,
    OSM_TILE_URL,
    reverseGeocode,
} from "./mapUtils";

/**
 * Interactive delivery pin selector for checkout using Leaflet + OpenStreetMap.
 * Automatically surfaces viewer's "My Position" when available and lets customer
 * click/drag to pin delivery destination.
 */
export default function LocationPickerMap({
    value,
    onChange,
    onAddressSuggested,
    className,
}) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const markerRef = useRef(null);
    const myPosMarkerRef = useRef(null);
    const geocodeSeqRef = useRef(0);
    const geocodeAbortRef = useRef(null);
    const onChangeRef = useRef(onChange);
    const onAddressSuggestedRef = useRef(onAddressSuggested);

    const [myPosition, setMyPosition] = useState(null);
    const [isLocating, setIsLocating] = useState(false);
    const [geoError, setGeoError] = useState("");

    useEffect(() => {
        onChangeRef.current = onChange;
        onAddressSuggestedRef.current = onAddressSuggested;
    }, [onChange, onAddressSuggested]);

    const applyCoordinates = async (lat, lng, fetchAddress = false) => {
        const rounded = {
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
        };
        const requestSeq = ++geocodeSeqRef.current;
        geocodeAbortRef.current?.abort();
        onChangeRef.current?.(rounded);
        if (fetchAddress && onAddressSuggestedRef.current) {
            const controller = new AbortController();
            geocodeAbortRef.current = controller;
            const addr = await reverseGeocode(rounded.lat, rounded.lng, {signal: controller.signal});
            if (!controller.signal.aborted && addr && requestSeq === geocodeSeqRef.current) {
                onAddressSuggestedRef.current(addr);
            }
        }
    };

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return undefined;

        const initial = value?.lat != null && value?.lng != null ? value : DEFAULT_MAP_CENTER;
        const map = L.map(containerRef.current, {
            center: [initial.lat, initial.lng],
            zoom: 13,
            zoomControl: true,
        });

        L.tileLayer(OSM_TILE_URL, {
            attribution: OSM_ATTRIBUTION,
            maxZoom: 19,
        }).addTo(map);

        map.on("click", (e) => {
            setGeoError("");
            applyCoordinates(e.latlng.lat, e.latlng.lng, true);
        });

        mapRef.current = map;

        // Silently resolve "My Position" on mount if browser permits geolocation
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const coords = {
                        lat: Number(pos.coords.latitude.toFixed(6)),
                        lng: Number(pos.coords.longitude.toFixed(6)),
                    };
                    setMyPosition(coords);
                },
                () => {
                    // User can still click "Use My Location" or click map directly
                },
                {enableHighAccuracy: true, maximumAge: 15000, timeout: 6000}
            );
        }

        return () => {
            geocodeSeqRef.current += 1;
            geocodeAbortRef.current?.abort();
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
            myPosMarkerRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        if (myPosition) {
            const pos = [myPosition.lat, myPosition.lng];
            if (!myPosMarkerRef.current) {
                myPosMarkerRef.current = L.marker(pos, {
                    interactive: false,
                    icon: createPinIcon({label: "My Position", color: "#0284c7"}),
                }).addTo(map);
            } else {
                myPosMarkerRef.current.setLatLng(pos);
            }
            if (!value?.lat) {
                map.setView(pos, 14, {animate: true});
            }
        } else if (myPosMarkerRef.current) {
            myPosMarkerRef.current.remove();
            myPosMarkerRef.current = null;
        }
    }, [myPosition, value?.lat]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        if (value?.lat == null || value?.lng == null) {
            if (markerRef.current) {
                markerRef.current.remove();
                markerRef.current = null;
            }
            return;
        }

        const latlng = [value.lat, value.lng];
        if (!markerRef.current) {
            const marker = L.marker(latlng, {
                draggable: true,
                icon: createPinIcon({label: "Destination", color: "#2563eb"}),
            }).addTo(map);

            marker.on("dragend", () => {
                const pos = marker.getLatLng();
                applyCoordinates(pos.lat, pos.lng, true);
            });

            markerRef.current = marker;
        } else {
            markerRef.current.setLatLng(latlng);
        }

        map.setView(latlng, Math.max(map.getZoom(), 14), {animate: true});
    }, [value]);

    const handleUseMyLocation = () => {
        if (!navigator.geolocation) {
            setGeoError("Browser location is not supported on this device.");
            return;
        }

        setIsLocating(true);
        setGeoError("");
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const coords = {
                    lat: Number(pos.coords.latitude.toFixed(6)),
                    lng: Number(pos.coords.longitude.toFixed(6)),
                };
                setMyPosition(coords);
                await applyCoordinates(coords.lat, coords.lng, true);
                setIsLocating(false);
            },
            (err) => {
                setIsLocating(false);
                if (err.code === err.PERMISSION_DENIED) {
                    setGeoError("Location permission denied. Click on the map to pin your destination instead.");
                } else {
                    setGeoError("Could not detect current location. Click on the map to set your pin.");
                }
            },
            {enableHighAccuracy: true, timeout: 10000}
        );
    };

    return (
        <div className={cn("space-y-3", className)}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0"/>
                    Click on the map or use GPS to set your exact delivery pin.
                </p>
                <div className="flex items-center gap-2">
                    {value?.lat != null && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                geocodeSeqRef.current += 1;
                                onChange?.(null);
                            }}
                            className="h-8 px-2.5 text-xs font-medium text-slate-500 hover:text-red-600 rounded-lg"
                        >
                            <Trash2 className="h-3.5 w-3.5 mr-1"/>
                            Clear Pin
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isLocating}
                        onClick={handleUseMyLocation}
                        className="h-8 px-3 text-xs font-medium rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                        {isLocating ? (
                            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin"/>
                        ) : (
                            <Crosshair className="h-3.5 w-3.5 mr-1.5"/>
                        )}
                        {isLocating ? "Locating..." : "Use My Location"}
                    </Button>
                </div>
            </div>

            <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <div ref={containerRef} className="w-full h-72 z-0" data-testid="checkout-location-map"/>
            </div>

            {geoError && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    {geoError}
                </p>
            )}

            {value?.lat != null && value?.lng != null && (
                <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
                    <span>Pinned Delivery Location</span>
                    <span className="font-mono font-medium">
                        {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
                    </span>
                </div>
            )}
        </div>
    );
}
