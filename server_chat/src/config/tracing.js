const { NodeSDK } = require('@opentelemetry/sdk-node');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
const { resourceFromAttributes } = require('@opentelemetry/resources');
const { ATTR_SERVICE_NAME } = require('@opentelemetry/semantic-conventions');

const endpoint = process.env.OTLP_TRACING_ENDPOINT;

let sdk = null;

if (endpoint) {
    sdk = new NodeSDK({
        resource: resourceFromAttributes({
            [ATTR_SERVICE_NAME]: 'ecom-chat-server',
        }),
        traceExporter: new OTLPTraceExporter({ url: endpoint }),
        instrumentations: [
            getNodeAutoInstrumentations({
                '@opentelemetry/instrumentation-fs': { enabled: false },
                '@opentelemetry/instrumentation-http': {
                    ignoreIncomingRequestHook: (req) =>
                        req.url === '/health' || req.url === '/' || req.url === '/metrics',
                },
            }),
        ],
    });

    sdk.start();
}

async function shutdownTracing() {
    if (!sdk) {
        return;
    }
    try {
        await sdk.shutdown();
    } catch (err) {
        const { logger } = require('./logger');
        logger.error('Failed to shut down OpenTelemetry SDK:', err);
    }
}

module.exports = { shutdownTracing };
