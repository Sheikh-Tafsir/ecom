package com.example.gateway.config;

import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationPredicate;
import io.micrometer.observation.ObservationRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.http.server.reactive.observation.ServerRequestObservationContext;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.http.server.reactive.MockServerHttpResponse;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ObservabilityConfigTest {

    private final ObservationPredicate predicate = new ObservabilityConfig().excludeActuatorObservations();

    @Test
    void excludesActuatorHttpObservations() {
        MockServerHttpRequest req = MockServerHttpRequest.get("/actuator/health").build();
        ServerRequestObservationContext ctx = new ServerRequestObservationContext(req, new MockServerHttpResponse(), Map.of());

        assertFalse(predicate.test("http.server.requests", ctx));
    }

    @Test
    void allowsApiHttpObservations() {
        MockServerHttpRequest req = MockServerHttpRequest.get("/api/products").build();
        ServerRequestObservationContext ctx = new ServerRequestObservationContext(req, new MockServerHttpResponse(), Map.of());

        assertTrue(predicate.test("http.server.requests", ctx));
    }

    @Test
    void excludesOrphanSecurityObservationsWhenRootHttpSkipped() {
        Observation.Context secCtx = new Observation.Context();
        assertFalse(predicate.test("spring.security.filterchains", secCtx));

        Observation.Context noopParentCtx = new Observation.Context();
        noopParentCtx.setParentObservation(Observation.NOOP);
        assertFalse(predicate.test("spring.security.authorizations", noopParentCtx));

        ObservationRegistry registry = ObservationRegistry.create();
        registry.observationConfig().observationHandler(context -> true);
        Observation activeParent = Observation.createNotStarted("http.server.requests", registry);
        Observation.Context activeParentCtx = new Observation.Context();
        activeParentCtx.setParentObservation(activeParent);
        assertTrue(predicate.test("spring.security.filterchains", activeParentCtx));
    }
}
