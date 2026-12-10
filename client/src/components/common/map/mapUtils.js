import L from "leaflet";

export const DEFAULT_MAP_CENTER = {lat: 23.8103, lng: 90.4125};

export const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export const ROUTE_TRAVEL_MODES = Object.freeze({
    BUS: "bus",
    CYCLE: "cycle",
    WALKING: "walking",
});

export const TRAVEL_MODE_CONFIG = Object.freeze({
    [ROUTE_TRAVEL_MODES.BUS]: {
        key: ROUTE_TRAVEL_MODES.BUS,
        label: "Bus",
        routeLabel: "Best Bus Route",
        osrmProfile: "car",
        fallbackOsrmProfile: "driving",
        googleTravelMode: "transit",
        fallbackSpeedKmh: 25,
        strokeColor: "#2563eb",
        casingColor: "#1e40af",
    },
    [ROUTE_TRAVEL_MODES.CYCLE]: {
        key: ROUTE_TRAVEL_MODES.CYCLE,
        label: "Cycle",
        routeLabel: "Best Cycle Route",
        osrmProfile: "bike",
        fallbackOsrmProfile: null,
        googleTravelMode: "bicycling",
        fallbackSpeedKmh: 15,
        strokeColor: "#059669",
        casingColor: "#047857",
    },
    [ROUTE_TRAVEL_MODES.WALKING]: {
        key: ROUTE_TRAVEL_MODES.WALKING,
        label: "Walking",
        routeLabel: "Best Walking Route",
        osrmProfile: "foot",
        fallbackOsrmProfile: null,
        googleTravelMode: "walking",
        fallbackSpeedKmh: 5,
        strokeColor: "#7c3aed",
        casingColor: "#5b21b6",
    },
});

export const normalizeTravelMode = (mode) => {
    const raw = typeof mode === "string" ? mode.trim().toLowerCase() : "";
    if (raw === ROUTE_TRAVEL_MODES.CYCLE || raw === "bike" || raw === "bicycle") {
        return ROUTE_TRAVEL_MODES.CYCLE;
    }
    if (raw === ROUTE_TRAVEL_MODES.WALKING || raw === "walk" || raw === "foot") {
        return ROUTE_TRAVEL_MODES.WALKING;
    }
    return ROUTE_TRAVEL_MODES.BUS;
};

const SAFE_HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const escapeHtml = (value) =>
    String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

/**
 * Create a self-contained SVG pin icon via Leaflet divIcon so marker assets never 404 in bundled builds.
 */
export const createPinIcon = ({label = "", color = "#2563eb", pulse = false} = {}) => {
    const safeColor = SAFE_HEX_COLOR_REGEX.test(color) ? color : "#2563eb";
    const safeLabel = label ? escapeHtml(label) : "";
    const pulseMarkup = pulse
        ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${safeColor};opacity:0.35;pointer-events:none;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>`
        : "";
    const badgeMarkup = safeLabel
        ? `<div style="position:absolute;top:-26px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;white-space:nowrap;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${safeLabel}</div>`
        : "";

    return L.divIcon({
        className: "ecom-map-pin",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `
            <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
                ${badgeMarkup}
                ${pulseMarkup}
                <span style="position:relative;width:18px;height:18px;border-radius:9999px;background:${safeColor};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.35);"></span>
            </div>
        `,
    });
};

/**
 * Calculate straight-line Haversine distance in kilometers between two {lat, lng} points.
 */
export const calculateDistanceKm = (from, to) => {
    if (
        from?.lat == null ||
        from?.lng == null ||
        to?.lat == null ||
        to?.lng == null
    ) {
        return null;
    }

    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(to.lat - from.lat);
    const dLng = toRad(to.lng - from.lng);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(from.lat)) *
            Math.cos(toRad(to.lat)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

export const formatDurationMinutes = (minutes) => {
    if (minutes == null || Number.isNaN(Number(minutes))) return null;
    const rounded = Math.max(1, Math.round(minutes));
    if (rounded < 60) return `${rounded} min`;
    const hours = Math.floor(rounded / 60);
    const rem = rounded % 60;
    return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
};

export const formatDistanceAndEta = (distanceKm, durationMinutes = null, mode = ROUTE_TRAVEL_MODES.BUS) => {
    if (distanceKm == null) return null;
    const distLabel =
        distanceKm < 1
            ? `${Math.max(20, Math.round(distanceKm * 1000))} m`
            : `${distanceKm.toFixed(1)} km`;
    const speed = TRAVEL_MODE_CONFIG[normalizeTravelMode(mode)].fallbackSpeedKmh;
    const etaMins =
        durationMinutes != null
            ? Math.max(1, Math.round(durationMinutes))
            : Math.max(1, Math.round((distanceKm / speed) * 60));
    return `${distLabel} away (~${formatDurationMinutes(etaMins)})`;
};

export const formatRouteSummary = (distanceKm, durationMinutes = null, mode = ROUTE_TRAVEL_MODES.BUS) => {
    if (distanceKm == null) return null;
    const distLabel =
        distanceKm < 1
            ? `${Math.max(20, Math.round(distanceKm * 1000))} m`
            : `${distanceKm.toFixed(1)} km`;
    const speed = TRAVEL_MODE_CONFIG[normalizeTravelMode(mode)].fallbackSpeedKmh;
    const etaMins =
        durationMinutes != null
            ? Math.max(1, Math.round(durationMinutes))
            : Math.max(1, Math.round((distanceKm / speed) * 60));
    return `${distLabel} route (~${formatDurationMinutes(etaMins)})`;
};

/**
 * Format an OSRM route leg step maneuver into a concise navigation instruction.
 */
export const formatManeuver = (step) => {
    const type = step?.maneuver?.type;
    const modifier = step?.maneuver?.modifier;
    const street = step?.name ? ` onto ${step.name}` : "";
    if (!type) return null;

    if (type === "arrive") return "Arrive at destination";
    if (type === "depart") return step?.name ? `Head along ${step.name}` : "Depart toward route";

    const action = modifier ? `${type} ${modifier}` : type;
    const capitalized = action.charAt(0).toUpperCase() + action.slice(1).replace(/-/g, " ");
    return `${capitalized}${street}`;
};

/**
 * Build a safe external Google Maps turn-by-turn directions URL for the selected travel mode.
 */
export const getGoogleMapsDirectionsUrl = (origin, destination, mode = ROUTE_TRAVEL_MODES.BUS) => {
    if (destination?.lat == null || destination?.lng == null) return null;
    const googleMode = TRAVEL_MODE_CONFIG[normalizeTravelMode(mode)].googleTravelMode;
    const destParam = encodeURIComponent(`${destination.lat},${destination.lng}`);
    if (origin?.lat != null && origin?.lng != null) {
        const originParam = encodeURIComponent(`${origin.lat},${origin.lng}`);
        return `https://www.google.com/maps/dir/?api=1&origin=${originParam}&destination=${destParam}&travelmode=${googleMode}`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${destParam}&travelmode=${googleMode}`;
};

const pickFastestOsrmRoute = (routes) => {
    if (!Array.isArray(routes)) return null;
    const validRoutes = routes.filter(
        (route) => Array.isArray(route?.geometry?.coordinates) && route.geometry.coordinates.length >= 2
    );
    if (validRoutes.length === 0) return null;
    return [...validRoutes].sort((a, b) => (a.duration ?? Infinity) - (b.duration ?? Infinity))[0];
};

/**
 * Fetch the best suggested road/path route between origin and destination for the requested
 * travel mode (bus/car, cycle, walking) using OSRM alternatives, gracefully falling back to
 * a direct dashed path when public routing endpoints are unavailable.
 */
export const fetchSuggestedRoute = async (
    origin,
    destination,
    {signal, mode = ROUTE_TRAVEL_MODES.BUS} = {}
) => {
    if (
        origin?.lat == null ||
        origin?.lng == null ||
        destination?.lat == null ||
        destination?.lng == null
    ) {
        return null;
    }

    const normalizedMode = normalizeTravelMode(mode);
    const modeConfig = TRAVEL_MODE_CONFIG[normalizedMode];

    const buildDirectFallback = () => {
        const distanceKm = calculateDistanceKm(origin, destination);
        const durationMinutes =
            distanceKm != null
                ? Math.max(1, Math.round((distanceKm / modeConfig.fallbackSpeedKmh) * 60))
                : null;
        return {
            coordinates: [
                [origin.lat, origin.lng],
                [destination.lat, destination.lng],
            ],
            distanceKm,
            durationMinutes,
            nextStep: null,
            source: "direct",
            mode: normalizedMode,
            alternativesCount: 0,
        };
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener("abort", onExternalAbort, {once: true});

    try {
        const coordsParam = `${encodeURIComponent(origin.lng)},${encodeURIComponent(origin.lat)};${encodeURIComponent(destination.lng)},${encodeURIComponent(destination.lat)}`;
        const candidateUrls = [
            `https://routing.openstreetmap.de/routed-${modeConfig.osrmProfile}/route/v1/driving/${coordsParam}?alternatives=true&overview=full&geometries=geojson&steps=true`,
            ...(modeConfig.fallbackOsrmProfile
                ? [
                    `https://router.project-osrm.org/route/v1/${modeConfig.fallbackOsrmProfile}/${coordsParam}?alternatives=true&overview=full&geometries=geojson&steps=true`,
                ]
                : []),
        ];

        for (const url of candidateUrls) {
            try {
                const res = await fetch(url, {
                    signal: controller.signal,
                    headers: {Accept: "application/json"},
                });
                if (!res.ok) continue;

                const data = await res.json();
                const route = pickFastestOsrmRoute(data?.routes);
                if (!route) continue;

                const coordinates = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
                const distanceKm =
                    typeof route.distance === "number"
                        ? route.distance / 1000
                        : calculateDistanceKm(origin, destination);
                const durationMinutes =
                    typeof route.duration === "number"
                        ? Math.max(1, Math.round(route.duration / 60))
                        : Math.max(1, Math.round(((distanceKm || 0) / modeConfig.fallbackSpeedKmh) * 60));

                const steps = route?.legs?.[0]?.steps || [];
                const meaningfulStep =
                    steps.find((s) => s?.maneuver?.type && s.maneuver.type !== "depart") || steps[0];

                return {
                    coordinates,
                    distanceKm,
                    durationMinutes,
                    nextStep: formatManeuver(meaningfulStep),
                    source: "osrm",
                    mode: normalizedMode,
                    alternativesCount: data.routes.length,
                };
            } catch (err) {
                if (signal?.aborted || err?.name === "AbortError") {
                    throw err;
                }
            }
        }

        return buildDirectFallback();
    } catch {
        return buildDirectFallback();
    } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onExternalAbort);
    }
};

/**
 * Interpolate linearly between two coordinate pairs for local delivery simulation.
 */
export const interpolateCoords = (from, to, progress) => ({
    lat: Number((from.lat + (to.lat - from.lat) * progress).toFixed(6)),
    lng: Number((from.lng + (to.lng - from.lng) * progress).toFixed(6)),
});

/**
 * Optional reverse geocoding via Nominatim; returns null smoothly if rate-limited or offline.
 */
export const reverseGeocode = async (lat, lng, {signal} = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener("abort", onExternalAbort, {once: true});
    try {
        const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
            {
                signal: controller.signal,
                headers: {Accept: "application/json"},
            }
        );
        if (!res.ok) return null;
        const data = await res.json();
        return data?.display_name || null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onExternalAbort);
    }
};
