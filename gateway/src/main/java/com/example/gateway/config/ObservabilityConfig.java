package com.example.gateway.config;

import io.micrometer.observation.ObservationPredicate;
import io.micrometer.observation.ObservationView;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.observation.ServerRequestObservationContext;

/**
 * Excludes Prometheus scrapes and container health checks under /actuator/**
 * from HTTP metrics and distributed trace export.
 */
@Configuration
public class ObservabilityConfig {

    @Bean
    public ObservationPredicate excludeActuatorObservations() {
        return (name, context) -> {
            if (context instanceof ServerRequestObservationContext reqCtx) {
                ServerHttpRequest carrier = reqCtx.getCarrier();
                if (carrier != null && carrier.getPath().value().startsWith("/actuator")) {
                    return false;
                }
            }
            if (name != null && name.startsWith("spring.security.") && context != null) {
                ObservationView parent = context.getParentObservation();
                return parent != null
                        && parent.getContextView() != null
                        && parent.getContextView().getName() != null;
            }
            return true;
        };
    }
}
