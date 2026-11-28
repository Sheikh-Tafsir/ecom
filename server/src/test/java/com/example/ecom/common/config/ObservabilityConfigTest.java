package com.example.ecom.common.config;

import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationPredicate;
import io.micrometer.observation.ObservationRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.http.server.observation.ServerRequestObservationContext;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ObservabilityConfigTest {

    private final ObservationPredicate predicate = new ObservabilityConfig().excludeActuatorObservations();

    @Test
    void excludesActuatorHttpObservations() {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/actuator/prometheus");
        ServerRequestObservationContext ctx = new ServerRequestObservationContext(req, new MockHttpServletResponse());

        assertFalse(predicate.test("http.server.requests", ctx));
    }

    @Test
    void allowsApiHttpObservations() {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/products");
        ServerRequestObservationContext ctx = new ServerRequestObservationContext(req, new MockHttpServletResponse());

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
