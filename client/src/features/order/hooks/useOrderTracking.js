import {useCallback, useEffect, useRef, useState} from "react";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {ORDER_STATUS} from "@/constants/order.constants";
import {useUserStore} from "@/store/useUserStore";
import {
    JOIN_ORDER_TRACKING_EVENT,
    LEAVE_ORDER_TRACKING_EVENT,
    ORDER_LOCATION_UPDATED_EVENT,
    ORDER_STATUS_UPDATED_EVENT,
} from "@/services/realtime/socketEvents";
import {DEFAULT_MAP_CENTER, interpolateCoords} from "@/components/common/map/mapUtils";

const fetchCurrentOrderLocation = async (orderId) => {
    const response = await AuthenticatedAxios.get(`/orders/${orderId}/location`);
    return response.data?.data ?? null;
};

/**
 * Manages live Socket.IO order status + courier location updates, browser "My Position"
 * tracking, and Delivery Man GPS / simulated movement broadcasting.
 */
export const useOrderTracking = ({order, userIsDelivery}) => {
    const queryClient = useQueryClient();
    const socket = useUserStore((state) => state.socket);

    const orderId = order?.id;
    const isShipped = order?.status === ORDER_STATUS.SHIPPED;

    const [liveLocation, setLiveLocation] = useState(null);
    const [myPosition, setMyPosition] = useState(null);
    const [isLocating, setIsLocating] = useState(false);
    const [isJoined, setIsJoined] = useState(false);
    const [isSharingGps, setIsSharingGps] = useState(false);
    const [isSimulating, setIsSimulating] = useState(false);
    const [locationError, setLocationError] = useState("");

    const watchIdRef = useRef(null);
    const lastGpsSentAtRef = useRef(0);
    const simTimerRef = useRef(null);

    const {data: initialLocation} = useQuery({
        enabled: Boolean(orderId && isShipped),
        queryKey: ["order-location", orderId],
        queryFn: () => fetchCurrentOrderLocation(orderId),
        staleTime: 10_000,
    });

    const courierLocation = isShipped ? liveLocation || initialLocation || null : null;

    const {mutate: sendLocation, isPending: isSendingLocation} = useMutation({
        mutationFn: ({lat, lng, heading}) =>
            AuthenticatedAxios.put(`/orders/${orderId}/location`, {lat, lng, heading}),
        onSuccess: (res) => {
            const loc = res?.data?.data;
            if (loc) {
                setLiveLocation(loc);
            }
            setLocationError("");
        },
        onError: (err) => {
            setLocationError(err?.response?.data?.message || "Failed to update delivery location");
        },
    });

    const sendLocationRef = useRef(sendLocation);
    useEffect(() => {
        sendLocationRef.current = sendLocation;
    }, [sendLocation]);

    const stopGps = useCallback(() => {
        if (watchIdRef.current != null && navigator.geolocation) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }
        setIsSharingGps(false);
    }, []);

    const stopSimulation = useCallback(() => {
        if (simTimerRef.current != null) {
            clearInterval(simTimerRef.current);
            simTimerRef.current = null;
        }
        setIsSimulating(false);
    }, []);

    const startGpsBroadcast = useCallback((silentError = false) => {
        if (!userIsDelivery || !isShipped || !orderId) return;
        if (!navigator.geolocation) {
            if (!silentError) {
                setLocationError("Device geolocation is unavailable in this browser.");
            }
            return;
        }

        if (watchIdRef.current != null) return;
        setLocationError("");
        setIsSharingGps(true);
        lastGpsSentAtRef.current = 0;

        watchIdRef.current = navigator.geolocation.watchPosition(
            (pos) => {
                const coords = {
                    lat: Number(pos.coords.latitude.toFixed(6)),
                    lng: Number(pos.coords.longitude.toFixed(6)),
                };
                setMyPosition(coords);

                const now = Date.now();
                if (now - lastGpsSentAtRef.current < 4000) return;
                lastGpsSentAtRef.current = now;
                sendLocationRef.current({
                    ...coords,
                    heading: pos.coords.heading != null && !Number.isNaN(pos.coords.heading)
                        ? pos.coords.heading
                        : null,
                });
            },
            (err) => {
                if (!silentError) {
                    setLocationError(
                        err.code === err.PERMISSION_DENIED
                            ? "Location permission denied. Use Simulate Movement or allow browser location."
                            : "Unable to read GPS coordinates from this device."
                    );
                }
                stopGps();
            },
            {enableHighAccuracy: true, maximumAge: 5000, timeout: 10000}
        );
    }, [userIsDelivery, isShipped, orderId, stopGps]);

    const requestMyPosition = useCallback((silentError = false) => {
        if (!navigator.geolocation) {
            if (!silentError) {
                setLocationError("Browser geolocation is not supported on this device.");
            }
            return;
        }

        setIsLocating(true);
        if (!silentError) setLocationError("");

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const coords = {
                    lat: Number(pos.coords.latitude.toFixed(6)),
                    lng: Number(pos.coords.longitude.toFixed(6)),
                };
                setMyPosition(coords);
                setIsLocating(false);
                if (userIsDelivery && isShipped && !isSimulating) {
                    sendLocationRef.current({
                        ...coords,
                        heading: pos.coords.heading != null && !Number.isNaN(pos.coords.heading)
                            ? pos.coords.heading
                            : null,
                    });
                }
            },
            (err) => {
                setIsLocating(false);
                if (!silentError) {
                    setLocationError(
                        err.code === err.PERMISSION_DENIED
                            ? "Location permission denied. Allow location access in browser settings."
                            : "Unable to determine your current location on this device."
                    );
                }
            },
            {enableHighAccuracy: true, maximumAge: 10000, timeout: 8000}
        );
    }, [userIsDelivery, isShipped, isSimulating]);

    // Auto-detect viewer GPS ("My Position") silently on order load,
    // and auto-start rider GPS watch if Delivery Man opens a SHIPPED order.
    useEffect(() => {
        if (!orderId) return;
        requestMyPosition(true);
        if (userIsDelivery && isShipped) {
            startGpsBroadcast(true);
        }
    }, [orderId, userIsDelivery, isShipped, requestMyPosition, startGpsBroadcast]);

    // Stop active broadcasts automatically if order leaves SHIPPED or unmounts
    useEffect(() => {
        if (!isShipped) {
            stopGps();
            stopSimulation();
            setLiveLocation(null);
        }
    }, [isShipped, stopGps, stopSimulation]);

    useEffect(() => () => {
        stopGps();
        stopSimulation();
    }, [stopGps, stopSimulation]);

    // Join authorized Socket.IO order room & subscribe to live status/location events
    useEffect(() => {
        if (!socket || !orderId) {
            setIsJoined(false);
            return undefined;
        }

        const joinRoom = () => {
            if (!socket.connected) return;
            socket.emit(JOIN_ORDER_TRACKING_EVENT, {orderId}, (ack) => {
                setIsJoined(Boolean(ack?.success));
            });
        };

        const handleLocationUpdated = (payload) => {
            if (payload?.orderId === orderId && payload?.location) {
                setLiveLocation(payload.location);
            }
        };

        const handleStatusUpdated = async (payload) => {
            if (payload?.orderId !== orderId) return;
            if (payload.status !== ORDER_STATUS.SHIPPED) {
                setLiveLocation(null);
            }
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.orders.detail(orderId)}),
                queryClient.invalidateQueries({queryKey: queryKeys.orders.all}),
                queryClient.invalidateQueries({queryKey: ["order-location", orderId]}),
            ]);
        };

        const handleDisconnect = () => {
            setIsJoined(false);
        };

        if (socket.connected) {
            joinRoom();
        }
        socket.on("connect", joinRoom);
        socket.on("disconnect", handleDisconnect);
        socket.on(ORDER_LOCATION_UPDATED_EVENT, handleLocationUpdated);
        socket.on(ORDER_STATUS_UPDATED_EVENT, handleStatusUpdated);

        return () => {
            if (socket.connected) {
                socket.emit(LEAVE_ORDER_TRACKING_EVENT, {orderId});
            }
            socket.off("connect", joinRoom);
            socket.off("disconnect", handleDisconnect);
            socket.off(ORDER_LOCATION_UPDATED_EVENT, handleLocationUpdated);
            socket.off(ORDER_STATUS_UPDATED_EVENT, handleStatusUpdated);
            setIsJoined(false);
        };
    }, [socket, orderId, queryClient]);

    const toggleGps = useCallback(() => {
        if (isSharingGps) {
            stopGps();
            return;
        }
        stopSimulation();
        startGpsBroadcast(false);
    }, [isSharingGps, stopGps, stopSimulation, startGpsBroadcast]);

    const toggleSimulate = useCallback(() => {
        if (isSimulating) {
            stopSimulation();
            return;
        }

        if (!userIsDelivery || !isShipped || !orderId) return;

        stopGps();
        setLocationError("");
        setIsSimulating(true);

        const target =
            order?.deliveryLat != null && order?.deliveryLng != null
                ? {lat: order.deliveryLat, lng: order.deliveryLng}
                : DEFAULT_MAP_CENTER;

        const start = myPosition || {
            lat: Number((target.lat - 0.018).toFixed(6)),
            lng: Number((target.lng - 0.016).toFixed(6)),
        };

        const totalSteps = 12;
        let step = 0;

        sendLocationRef.current({...start, heading: 45});

        simTimerRef.current = setInterval(() => {
            step += 1;
            const progress = Math.min(1, step / totalSteps);
            const nextPos = interpolateCoords(start, target, progress);
            setMyPosition(nextPos);
            sendLocationRef.current({...nextPos, heading: 45});
            if (step >= totalSteps) {
                stopSimulation();
            }
        }, 2000);
    }, [isSimulating, stopSimulation, stopGps, userIsDelivery, isShipped, orderId, order?.deliveryLat, order?.deliveryLng, myPosition]);

    return {
        courierLocation,
        myPosition,
        isLocating,
        isRealtimeConnected: Boolean(socket?.connected && isJoined),
        isSharingGps,
        isSimulating,
        isSendingLocation,
        locationError,
        requestMyPosition,
        toggleGps,
        toggleSimulate,
    };
};
