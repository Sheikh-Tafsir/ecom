import {useEffect, useMemo, useRef, useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
    Bike,
    Bus,
    Crosshair,
    ExternalLink,
    Footprints,
    Loader2,
    MapPin,
    Navigation,
    Play,
    RefreshCw,
    Route,
    Square,
} from "lucide-react";

import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {ORDER_STATUS} from "@/constants/order.constants";
import {getTimeAgo} from "@/utils/DateUtils";
import {cn} from "@/lib/utils";
import {
    calculateDistanceKm,
    createPinIcon,
    DEFAULT_MAP_CENTER,
    fetchSuggestedRoute,
    formatDistanceAndEta,
    formatRouteSummary,
    getGoogleMapsDirectionsUrl,
    OSM_ATTRIBUTION,
    OSM_TILE_URL,
    ROUTE_TRAVEL_MODES,
    TRAVEL_MODE_CONFIG,
} from "./mapUtils";

const ROUTE_REFETCH_THRESHOLD_KM = 0.08;

const TRAVEL_MODE_BUTTONS = [
    {id: ROUTE_TRAVEL_MODES.BUS, label: "Bus", Icon: Bus},
    {id: ROUTE_TRAVEL_MODES.CYCLE, label: "Cycle", Icon: Bike},
    {id: ROUTE_TRAVEL_MODES.WALKING, label: "Walking", Icon: Footprints},
];

/**
 * Real-time customer <-> delivery man tracking map card for OrderDetails.
 * Plots Destination, viewer's current GPS ("My Position"), active Courier position,
 * and a suggested driving road route from current/courier position to the destination.
 */
export default function LiveDeliveryMap({
    order,
    courierLocation,
    myPosition,
    isLocating,
    userIsDelivery,
    isRealtimeConnected,
    isSharingGps,
    isSimulating,
    isSendingLocation,
    locationError,
    onRequestMyPosition,
    onToggleGps,
    onToggleSimulate,
}) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const customerMarkerRef = useRef(null);
    const myMarkerRef = useRef(null);
    const courierMarkerRef = useRef(null);
    const routeCasingRef = useRef(null);
    const routeLineRef = useRef(null);
    const lastBoundsSignatureRef = useRef("");
    const lastRoutedOriginRef = useRef(null);
    const lastRoutedDestRef = useRef(null);
    const lastRoutedModeRef = useRef(null);

    const [travelMode, setTravelMode] = useState(ROUTE_TRAVEL_MODES.BUS);
    const [routeResult, setRouteResult] = useState(null);
    const [isRouting, setIsRouting] = useState(false);
    const [routeRefreshNonce, setRouteRefreshNonce] = useState(0);
    const lastRefreshNonceRef = useRef(0);
    const routeFetchControllerRef = useRef(null);

    const hasDestination = order?.deliveryLat != null && order?.deliveryLng != null;
    const isShipped = order?.status === ORDER_STATUS.SHIPPED;
    const isDelivered = order?.status === ORDER_STATUS.DELIVERED || order?.status === ORDER_STATUS.COMPLETED;

    const destination = useMemo(
        () => (hasDestination ? {lat: order.deliveryLat, lng: order.deliveryLng} : null),
        [hasDestination, order?.deliveryLat, order?.deliveryLng]
    );
    const activeCourier = useMemo(
        () =>
            isShipped && courierLocation?.lat != null && courierLocation?.lng != null
                ? {lat: courierLocation.lat, lng: courierLocation.lng}
                : null,
        [isShipped, courierLocation?.lat, courierLocation?.lng]
    );

    const routeOrigin = activeCourier || (userIsDelivery ? myPosition : null);
    const routeDestination = destination || (!userIsDelivery && activeCourier ? myPosition : null);
    const origin = routeOrigin;
    const activeRouteResult = routeResult?.mode === travelMode ? routeResult : null;
    const activeModeConfig = TRAVEL_MODE_CONFIG[travelMode];
    const directDistanceKm = calculateDistanceKm(origin, routeDestination);
    const displayDistanceSummary =
        activeRouteResult?.distanceKm != null
            ? formatRouteSummary(activeRouteResult.distanceKm, activeRouteResult.durationMinutes, travelMode)
            : formatDistanceAndEta(directDistanceKm, null, travelMode);

    const googleMapsUrl = useMemo(
        () => getGoogleMapsDirectionsUrl(routeOrigin || myPosition, routeDestination, travelMode),
        [routeOrigin, myPosition, routeDestination, travelMode]
    );

    // Reset mode & cached route state when switching to another order
    useEffect(() => {
        setTravelMode(ROUTE_TRAVEL_MODES.BUS);
        setRouteResult(null);
        setRouteRefreshNonce(0);
        lastRefreshNonceRef.current = 0;
        lastRoutedOriginRef.current = null;
        lastRoutedDestRef.current = null;
        lastRoutedModeRef.current = null;
    }, [order?.id]);

    // Initialize Leaflet map once per order
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return undefined;

        const initial = activeCourier || myPosition || destination || DEFAULT_MAP_CENTER;
        const map = L.map(containerRef.current, {
            center: [initial.lat, initial.lng],
            zoom: 13,
            zoomControl: true,
        });

        L.tileLayer(OSM_TILE_URL, {
            attribution: OSM_ATTRIBUTION,
            maxZoom: 19,
        }).addTo(map);

        mapRef.current = map;
        lastBoundsSignatureRef.current = "";

        return () => {
            map.remove();
            mapRef.current = null;
            customerMarkerRef.current = null;
            myMarkerRef.current = null;
            courierMarkerRef.current = null;
            routeCasingRef.current = null;
            routeLineRef.current = null;
            lastBoundsSignatureRef.current = "";
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [order?.id]);

    const originLat = routeOrigin?.lat ?? null;
    const originLng = routeOrigin?.lng ?? null;
    const destLat = routeDestination?.lat ?? null;
    const destLng = routeDestination?.lng ?? null;

    // Abort any pending route fetch on unmount
    useEffect(() => () => {
        routeFetchControllerRef.current?.abort();
    }, []);

    // Fetch best route for the selected travel mode whenever origin, destination, or mode changes
    useEffect(() => {
        if (originLat == null || originLng == null || destLat == null || destLng == null || isDelivered) {
            routeFetchControllerRef.current?.abort();
            routeFetchControllerRef.current = null;
            setRouteResult(null);
            setIsRouting(false);
            lastRoutedOriginRef.current = null;
            lastRoutedDestRef.current = null;
            lastRoutedModeRef.current = null;
            return;
        }

        const currentOrigin = {lat: originLat, lng: originLng};
        const currentDest = {lat: destLat, lng: destLng};

        const destChanged =
            !lastRoutedDestRef.current ||
            lastRoutedDestRef.current.lat !== destLat ||
            lastRoutedDestRef.current.lng !== destLng;
        const modeChanged = lastRoutedModeRef.current !== travelMode;
        const movedKm = lastRoutedOriginRef.current
            ? calculateDistanceKm(lastRoutedOriginRef.current, currentOrigin)
            : Infinity;
        const manualRefresh = routeRefreshNonce !== lastRefreshNonceRef.current;

        if (!destChanged && !modeChanged && !manualRefresh && movedKm < ROUTE_REFETCH_THRESHOLD_KM) {
            return;
        }

        lastRefreshNonceRef.current = routeRefreshNonce;
        lastRoutedOriginRef.current = currentOrigin;
        lastRoutedDestRef.current = currentDest;
        lastRoutedModeRef.current = travelMode;

        routeFetchControllerRef.current?.abort();
        const controller = new AbortController();
        routeFetchControllerRef.current = controller;
        setIsRouting(true);

        fetchSuggestedRoute(currentOrigin, currentDest, {signal: controller.signal, mode: travelMode})
            .then((result) => {
                if (!controller.signal.aborted && result) {
                    setRouteResult(result);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setIsRouting(false);
                }
            });
    }, [originLat, originLng, destLat, destLng, isDelivered, travelMode, routeRefreshNonce]);

    // Sync markers and suggested route polyline onto Leaflet map
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        // 1. Customer destination marker
        if (destination) {
            const pos = [destination.lat, destination.lng];
            if (!customerMarkerRef.current) {
                customerMarkerRef.current = L.marker(pos, {
                    icon: createPinIcon({label: "Destination", color: "#2563eb"}),
                }).addTo(map);
            } else {
                customerMarkerRef.current.setLatLng(pos);
            }
        } else if (customerMarkerRef.current) {
            customerMarkerRef.current.remove();
            customerMarkerRef.current = null;
        }

        // 2. Live courier marker (from server/Redis while SHIPPED)
        if (activeCourier) {
            const pos = [activeCourier.lat, activeCourier.lng];
            const label = userIsDelivery
                ? "My Position (Rider)"
                : (courierLocation?.deliveryManName?.split(" ")[0] || "Rider");
            if (!courierMarkerRef.current) {
                courierMarkerRef.current = L.marker(pos, {
                    icon: createPinIcon({label, color: "#059669", pulse: true}),
                }).addTo(map);
            } else {
                courierMarkerRef.current.setLatLng(pos);
                courierMarkerRef.current.setIcon(createPinIcon({label, color: "#059669", pulse: true}));
            }
        } else if (courierMarkerRef.current) {
            courierMarkerRef.current.remove();
            courierMarkerRef.current = null;
        }

        // 3. Viewer's own local GPS ("My Position") marker when distinct from server courier pin
        const showSeparateMyMarker = Boolean(
            myPosition && !(userIsDelivery && activeCourier)
        );
        if (showSeparateMyMarker) {
            const pos = [myPosition.lat, myPosition.lng];
            if (!myMarkerRef.current) {
                myMarkerRef.current = L.marker(pos, {
                    icon: createPinIcon({label: "My Position", color: "#0284c7", pulse: false}),
                }).addTo(map);
            } else {
                myMarkerRef.current.setLatLng(pos);
            }
        } else if (myMarkerRef.current) {
            myMarkerRef.current.remove();
            myMarkerRef.current = null;
        }

        // 4. Suggested best route polyline (with dashed direct fallback when routing service is unavailable)
        const hasRoute = Boolean(routeDestination && routeOrigin);
        if (hasRoute) {
            const isRoadRoute = activeRouteResult?.source === "osrm" && activeRouteResult.coordinates?.length > 1;
            const polylinePoints = isRoadRoute
                ? [[routeOrigin.lat, routeOrigin.lng], ...activeRouteResult.coordinates]
                : [
                    [routeOrigin.lat, routeOrigin.lng],
                    [routeDestination.lat, routeDestination.lng],
                ];

            if (isRoadRoute) {
                if (!routeCasingRef.current) {
                    routeCasingRef.current = L.polyline(polylinePoints, {
                        color: activeModeConfig.casingColor,
                        weight: 7,
                        opacity: 0.22,
                    }).addTo(map);
                } else {
                    routeCasingRef.current.setStyle({color: activeModeConfig.casingColor});
                    routeCasingRef.current.setLatLngs(polylinePoints);
                }
            } else if (routeCasingRef.current) {
                routeCasingRef.current.remove();
                routeCasingRef.current = null;
            }

            if (routeLineRef.current) {
                routeLineRef.current.remove();
            }
            routeLineRef.current = L.polyline(polylinePoints, {
                color: activeModeConfig.strokeColor,
                weight: isRoadRoute ? 4 : 3,
                dashArray: isRoadRoute ? null : "6 8",
                opacity: isRoadRoute ? 0.9 : 0.75,
            }).addTo(map);
        } else {
            if (routeCasingRef.current) {
                routeCasingRef.current.remove();
                routeCasingRef.current = null;
            }
            if (routeLineRef.current) {
                routeLineRef.current.remove();
                routeLineRef.current = null;
            }
        }

        // Fit map cleanly whenever marker/route presence changes
        const routeFitPoints =
            activeRouteResult?.source === "osrm" && activeRouteResult.coordinates?.length > 1
                ? activeRouteResult.coordinates
                : [];
        const markerPoints = [destination, activeCourier, showSeparateMyMarker ? myPosition : null]
            .filter(Boolean)
            .map((p) => [p.lat, p.lng]);
        const fitPoints = [...markerPoints, ...routeFitPoints];
        const signature = `${order?.id || ""}:${Boolean(destination)}:${Boolean(routeDestination)}:${Boolean(activeCourier)}:${showSeparateMyMarker}:${travelMode}:${activeRouteResult?.source || "none"}:${activeRouteResult?.coordinates?.length || 0}`;

        if (fitPoints.length > 1 && lastBoundsSignatureRef.current !== signature) {
            map.fitBounds(fitPoints, {padding: [48, 48], maxZoom: 15});
            lastBoundsSignatureRef.current = signature;
        } else if (markerPoints.length === 1 && lastBoundsSignatureRef.current !== signature) {
            map.setView(markerPoints[0], 14);
            lastBoundsSignatureRef.current = signature;
        }
    }, [
        order?.id,
        destination,
        routeDestination,
        activeCourier,
        myPosition,
        userIsDelivery,
        courierLocation?.deliveryManName,
        routeOrigin,
        activeRouteResult,
        travelMode,
        activeModeConfig,
    ]);

    const getStatusBanner = () => {
        if (isDelivered) {
            return {
                tone: "bg-emerald-50 border-emerald-200 text-emerald-800",
                message: "Order delivered. Live location sharing has ended.",
            };
        }
        if (isShipped && activeCourier) {
            return {
                tone: "bg-emerald-50 border-emerald-200 text-emerald-900",
                message: `${courierLocation?.deliveryManName || "Delivery Partner"} is on the way${
                    displayDistanceSummary ? ` · ${displayDistanceSummary}` : ""
                }`,
            };
        }
        if (isShipped) {
            return {
                tone: "bg-blue-50 border-blue-200 text-blue-900",
                message: userIsDelivery
                    ? `Order is Shipped${displayDistanceSummary ? ` · ${displayDistanceSummary}` : ""}. Use device GPS or Simulate Movement to broadcast live to the customer.`
                    : "Out for delivery — live rider position will appear as soon as the courier broadcasts.",
            };
        }
        return {
            tone: "bg-slate-50 border-slate-200 text-slate-700",
            message: `Current order status: ${order?.status || "Pending"}. Live courier tracking activates once shipped.`,
        };
    };

    const banner = getStatusBanner();
    const hasRouteBetweenParties = Boolean(routeOrigin && routeDestination);
    const showRouteBar = Boolean(!isDelivered && (hasRouteBetweenParties || (hasDestination && (userIsDelivery || isShipped))));

    return (
        <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
            <CardHeader className="border-b border-slate-200 bg-white px-6 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <CardTitle className="text-base font-semibold text-slate-900">
                            Live Delivery Tracking
                        </CardTitle>
                        <CardDescription className="text-xs text-slate-500 mt-0.5">
                            Order status, your position, and suggested delivery route
                        </CardDescription>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isLocating}
                            onClick={() => onRequestMyPosition?.(false)}
                            className="h-8 px-3 text-xs font-medium rounded-lg border-slate-200 text-slate-700"
                        >
                            {isLocating ? (
                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin"/>
                            ) : (
                                <Crosshair className="h-3.5 w-3.5 mr-1.5"/>
                            )}
                            Locate Me
                        </Button>

                        <span
                            className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border",
                                isRealtimeConnected
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-slate-50 text-slate-600 border-slate-200"
                            )}
                        >
                            <span
                                className={cn(
                                    "w-1.5 h-1.5 rounded-full",
                                    isRealtimeConnected ? "bg-emerald-600" : "bg-slate-400"
                                )}
                            />
                            {isRealtimeConnected ? "Live Sync" : "Connecting"}
                        </span>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="p-6 space-y-4">
                <div className={cn("px-4 py-2.5 rounded-lg border text-sm font-medium flex flex-wrap items-center justify-between gap-2", banner.tone)}>
                    <span>{banner.message}</span>
                    {activeCourier && courierLocation?.updatedAt && (
                        <span className="text-xs opacity-80">
                            Updated {getTimeAgo(courierLocation.updatedAt)}
                        </span>
                    )}
                </div>

                {showRouteBar && (
                    <div className="space-y-3 px-4 py-3 rounded-lg border border-blue-200 bg-blue-50/70">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0">
                                <Route className="h-4 w-4 text-blue-600 shrink-0 mt-0.5"/>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900">
                                        <span>
                                            {!hasRouteBetweenParties
                                                ? "Best Route Pending Location"
                                                : isRouting && !activeRouteResult
                                                    ? `Finding ${activeModeConfig.routeLabel}...`
                                                    : activeRouteResult?.source === "osrm"
                                                        ? activeModeConfig.routeLabel
                                                        : `${activeModeConfig.label} Direct Estimate`}
                                        </span>
                                        {hasRouteBetweenParties && displayDistanceSummary && (
                                            <span className="text-blue-700 font-medium">
                                                · {displayDistanceSummary}
                                            </span>
                                        )}
                                        {isRouting && (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600"/>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-600 mt-0.5 truncate">
                                        {!hasRouteBetweenParties
                                            ? "Enable location sharing or wait for the active rider pin to plot the best route."
                                            : activeRouteResult?.nextStep
                                                ? `Next: ${activeRouteResult.nextStep}`
                                                : activeRouteResult?.source === "direct"
                                                    ? `Road routing unavailable; showing estimated ${activeModeConfig.label.toLowerCase()} path.`
                                                    : isRouting && !activeRouteResult
                                                        ? `Calculating ${activeModeConfig.label.toLowerCase()} path between active locations...`
                                                        : `Following shortest ${activeModeConfig.label.toLowerCase()} route between active locations.`}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                {hasRouteBetweenParties && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={isRouting}
                                        onClick={() => setRouteRefreshNonce((n) => n + 1)}
                                        className="h-8 px-2.5 text-xs bg-white border-blue-200 text-slate-700 hover:bg-blue-50"
                                    >
                                        <RefreshCw className={cn("h-3.5 w-3.5 mr-1", isRouting && "animate-spin")}/>
                                        Refresh Route
                                    </Button>
                                )}
                                {googleMapsUrl && (
                                    <Button
                                        asChild
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 px-2.5 text-xs bg-white border-blue-200 text-blue-700 hover:bg-blue-50"
                                    >
                                        <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
                                            Open Directions
                                            <ExternalLink className="h-3.5 w-3.5 ml-1"/>
                                        </a>
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div
                            role="group"
                            aria-label="Route travel mode"
                            className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-blue-200/70"
                        >
                            <span className="text-[11px] font-medium text-slate-600 mr-1">Best route by:</span>
                            {TRAVEL_MODE_BUTTONS.map(({id, label, Icon}) => {
                                const isActive = travelMode === id;
                                return (
                                    <Button
                                        key={id}
                                        type="button"
                                        size="sm"
                                        variant={isActive ? "default" : "outline"}
                                        aria-pressed={isActive}
                                        onClick={() => setTravelMode(id)}
                                        className={cn(
                                            "h-7 px-2.5 text-xs font-medium rounded-md",
                                            isActive
                                                ? "bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
                                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                                        )}
                                    >
                                        <Icon className="h-3.5 w-3.5 mr-1.5"/>
                                        {label}
                                    </Button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {userIsDelivery && isShipped && (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div>
                            <p className="text-xs font-medium text-slate-800">
                                Courier Broadcast Controls
                            </p>
                            <p className="text-xs text-slate-500">
                                Broadcast live GPS or simulate movement along the route.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant={isSharingGps ? "destructive" : "default"}
                                disabled={isSendingLocation && !isSharingGps}
                                onClick={onToggleGps}
                                className={cn(
                                    "h-8 px-3 rounded-lg text-xs font-medium",
                                    !isSharingGps && "bg-emerald-600 hover:bg-emerald-700 text-white"
                                )}
                            >
                                {isSharingGps ? (
                                    <>
                                        <Square className="h-3.5 w-3.5 mr-1.5"/>
                                        Stop GPS
                                    </>
                                ) : (
                                    <>
                                        <Navigation className="h-3.5 w-3.5 mr-1.5"/>
                                        Share Live GPS
                                    </>
                                )}
                            </Button>

                            <Button
                                type="button"
                                size="sm"
                                variant={isSimulating ? "destructive" : "outline"}
                                onClick={onToggleSimulate}
                                className="h-8 px-3 rounded-lg text-xs font-medium"
                            >
                                {isSimulating ? (
                                    <>
                                        <Square className="h-3.5 w-3.5 mr-1.5"/>
                                        Stop Simulation
                                    </>
                                ) : (
                                    <>
                                        <Play className="h-3.5 w-3.5 mr-1.5"/>
                                        Simulate Movement
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                )}

                {locationError && (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {locationError}
                    </p>
                )}

                <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                    <div ref={containerRef} className="w-full h-96 z-0" data-testid="live-delivery-map"/>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-4">
                        <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block"/>
                            Destination {hasDestination ? "" : "(Pin not set)"}
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block"/>
                            My Position {myPosition ? "" : "(Unavailable)"}
                        </span>
                        {isShipped && (
                            <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"/>
                                Delivery Man {activeCourier ? "(Live)" : "(Waiting)"}
                            </span>
                        )}
                        {hasRouteBetweenParties && (
                            <span className="flex items-center gap-1.5">
                                <span
                                    className={cn(
                                        "w-4 inline-block",
                                        activeRouteResult?.source === "osrm" ? "h-1 rounded-full" : "h-0 border-t-2 border-dashed"
                                    )}
                                    style={
                                        activeRouteResult?.source === "osrm"
                                            ? {backgroundColor: activeModeConfig.strokeColor}
                                            : {borderColor: activeModeConfig.strokeColor}
                                    }
                                />
                                {activeModeConfig.label} Route
                            </span>
                        )}
                    </div>
                    {hasDestination && (
                        <span className="font-mono text-xs flex items-center gap-1 text-slate-600">
                            <MapPin className="h-3.5 w-3.5 text-blue-600"/>
                            {order.deliveryLat.toFixed(4)}, {order.deliveryLng.toFixed(4)}
                        </span>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
