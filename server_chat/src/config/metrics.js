const client = require('prom-client');

const register = new client.Registry();

register.setDefaultLabels({
    application: 'ecom-chat-server',
});

client.collectDefaultMetrics({
    register,
    prefix: 'chat_server_',
});

const httpRequestsTotal = new client.Counter({
    name: 'chat_server_http_requests_total',
    help: 'Total number of HTTP requests handled by chat-server',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
    name: 'chat_server_http_request_duration_seconds',
    help: 'HTTP request latency in seconds for chat-server',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [register],
});

const websocketConnectionsActive = new client.Gauge({
    name: 'chat_websocket_connections_active',
    help: 'Number of active Socket.IO connections',
    registers: [register],
});

const socketEventsTotal = new client.Counter({
    name: 'chat_socket_events_total',
    help: 'Total Socket.IO lifecycle events',
    labelNames: ['event'],
    registers: [register],
});

function resolveRouteLabel(req) {
    if (req.route && req.route.path) {
        return `${req.baseUrl || ''}${req.route.path}`;
    }
    if (req.path === '/health' || req.path === '/metrics' || req.path === '/chats/v3/api-docs') {
        return req.path;
    }
    return 'unmatched';
}

function httpMetricsMiddleware(req, res, next) {
    if (req.path === '/metrics') {
        return next();
    }

    const end = httpRequestDurationSeconds.startTimer();
    res.on('finish', () => {
        const labels = {
            method: req.method,
            route: resolveRouteLabel(req),
            status_code: String(res.statusCode),
        };
        httpRequestsTotal.inc(labels);
        end(labels);
    });

    next();
}

module.exports = {
    register,
    httpMetricsMiddleware,
    websocketConnectionsActive,
    socketEventsTotal,
};
