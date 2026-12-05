import L from "leaflet";

export const DEFAULT_MAP_CENTER = {lat: 23.8103, lng: 90.4125};

export const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/**
 * Create a self-contained SVG pin icon via Leaflet divIcon so marker assets never 404 in bundled builds.
 */
export const createPinIcon = ({label = "", color = "#2563eb", pulse = false} = {}) => {
    const safeColor = color;
    const pulseMarkup = pulse
        ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${safeColor};opacity:0.35;animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>`
        : "";
    const badgeMarkup = label
        ? `<div style="position:absolute;top:-26px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${label}</div>`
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

export const formatDistanceAndEta = (distanceKm, durationMinutes = null) => {
    if (distanceKm == null) return null;
    const distLabel =
        distanceKm < 1
            ? `${Math.max(20, Math.round(distanceKm * 1000))} m`
            : `${distanceKm.toFixed(1)} km`;
    const etaMins =
        durationMinutes != null
            ? Math.max(1, Math.round(durationMinutes))
            : Math.max(1, Math.round((distanceKm / 25) * 60));
    return `${distLabel} away (~${formatDurationMinutes(etaMins)})`;
};

export const formatRouteSummary = (distanceKm, durationMinutes = null) => {
    if (distanceKm == null) return null;
    const distLabel =
        distanceKm < 1
            ? `${Math.max(20, Math.round(distanceKm * 1000))} m`
            : `${distanceKm.toFixed(1)} km`;
    const etaMins =
        durationMinutes != null
            ? Math.max(1, Math.round(durationMinutes))
            : Math.max(1, Math.round((distanceKm / 25) * 60));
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
 * Build a safe external Google Maps turn-by-turn directions URL.
 */
export const getGoogleMapsDirectionsUrl = (origin, destination) => {
    if (destination?.lat == null || destination?.lng == null) return null;
    const destParam = encodeURIComponent(`${destination.lat},${destination.lng}`);
    if (origin?.lat != null && origin?.lng != null) {
        const originParam = encodeURIComponent(`${origin.lat},${origin.lng}`);
        return `https://www.google.com/maps/dir/?api=1&origin=${originParam}&destination=${destParam}&travelmode=driving`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${destParam}&travelmode=driving`;
};

/**
 * Fetch a suggested road route between origin and destination using OSRM (driving profile),
 * gracefully falling back to a direct dashed path if the public routing endpoint is unavailable.
 */
export const fetchSuggestedRoute = async (origin, destination, {signal} = {}) => {
    if (
        origin?.lat == null ||
        origin?.lng == null ||
        destination?.lat == null ||
        destination?.lng == null
    ) {
        return null;
    }

    const buildDirectFallback = () => {
        const distanceKm = calculateDistanceKm(origin, destination);
        const durationMinutes = distanceKm != null ? Math.max(1, Math.round((distanceKm / 25) * 60)) : null;
        return {
            coordinates: [
                [origin.lat, origin.lng],
                [destination.lat, destination.lng],
            ],
            distanceKm,
            durationMinutes,
            nextStep: null,
            source: "direct",
        };
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener("abort", onExternalAbort, {once: true});

    try {
        const coordsParam = `${encodeURIComponent(origin.lng)},${encodeURIComponent(origin.lat)};${encodeURIComponent(destination.lng)},${encodeURIComponent(destination.lat)}`;
        const res = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson&steps=true`,
            {
                signal: controller.signal,
                headers: {Accept: "application/json"},
            }
        );

        if (!res.ok) {
            return buildDirectFallback();
        }

        const data = await res.json();
        const route = data?.routes?.[0];
        const rawCoords = route?.geometry?.coordinates;
        if (!Array.isArray(rawCoords) || rawCoords.length < 2) {
            return buildDirectFallback();
        }

        const coordinates = rawCoords.map(([lng, lat]) => [lat, lng]);
        const distanceKm = typeof route.distance === "number" ? route.distance / 1000 : calculateDistanceKm(origin, destination);
        const durationMinutes =
            typeof route.duration === "number"
                ? Math.max(1, Math.round(route.duration / 60))
                : Math.max(1, Math.round(((distanceKm || 0) / 25) * 60));

        const steps = route?.legs?.[0]?.steps || [];
        const meaningfulStep = steps.find((s) => s?.maneuver?.type && s.maneuver.type !== "depart") || steps[0];

        return {
            coordinates,
            distanceKm,
            durationMinutes,
            nextStep: formatManeuver(meaningfulStep),
            source: "osrm",
        };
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
export const reverseGeocode = async (lat, lng) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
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
    }
};
