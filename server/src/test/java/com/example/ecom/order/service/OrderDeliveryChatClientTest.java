package com.example.ecom.order.service;

import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.model.Order;
import com.example.ecom.user.user.model.User;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.UUID;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.ExpectedCount.times;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withBadRequest;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class OrderDeliveryChatClientTest {

    private static final String CHAT_URL = "http://chat.internal:3001";
    private static final String INTERNAL_KEY = "test-internal-key";

    private Order buildAssignedOrder() {
        User customer = new User();
        customer.setId(UUID.randomUUID());

        User courier = new User();
        courier.setId(UUID.randomUUID());
        courier.setName("Courier Alex");

        Order order = new Order();
        order.setId(UUID.randomUUID());
        order.setUser(customer);
        order.setDeliveryMan(courier);
        order.setStatus(OrderStatus.ACCEPTED);
        return order;
    }

    @Test
    void syncOrderDeliveryChat_withTaskExecutor_dispatchesAsynchronouslyAndRetriesTransientFailure() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(once(), requestTo(CHAT_URL + "/chats/internal/delivery/sync"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Internal-Service-Key", INTERNAL_KEY))
                .andExpect(jsonPath("$.deliveryManName").value("Courier Alex"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        server.expect(once(), requestTo(CHAT_URL + "/chats/internal/delivery/sync"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Internal-Service-Key", INTERNAL_KEY))
                .andExpect(jsonPath("$.deliveryManName").value("Courier Alex"))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));

        AtomicInteger executorInvocations = new AtomicInteger();
        Executor inlineTrackingExecutor = command -> {
            executorInvocations.incrementAndGet();
            command.run();
        };

        OrderDeliveryChatClient client = new OrderDeliveryChatClient(
                CHAT_URL, INTERNAL_KEY, inlineTrackingExecutor, builder.build());

        client.syncOrderDeliveryChat(buildAssignedOrder(), null, UUID.randomUUID());

        assertEquals(1, executorInvocations.get());
        server.verify();
    }

    @Test
    void syncOrderDeliveryChat_twoTransientFailures_stopsAfterTwoAttempts() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(times(2), requestTo(CHAT_URL + "/chats/internal/delivery/sync"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.BAD_GATEWAY));

        OrderDeliveryChatClient client = new OrderDeliveryChatClient(
                CHAT_URL, INTERNAL_KEY, null, builder.build());

        client.syncOrderDeliveryChat(buildAssignedOrder(), null, UUID.randomUUID());

        server.verify();
    }

    @Test
    void syncOrderDeliveryChat_nonRetryableBadRequest_doesNotRetry() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(once(), requestTo(CHAT_URL + "/chats/internal/delivery/sync"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withBadRequest());

        OrderDeliveryChatClient client = new OrderDeliveryChatClient(
                CHAT_URL, INTERNAL_KEY, null, builder.build());

        client.syncOrderDeliveryChat(buildAssignedOrder(), null, UUID.randomUUID());

        server.verify();
    }

    @Test
    void twoArgConstructor_initializesWithoutExecutor() {
        OrderDeliveryChatClient client = new OrderDeliveryChatClient(CHAT_URL, INTERNAL_KEY);
        assertNotNull(client);
    }

    @Test
    void springWiring_supportsBothPresentAndAbsentTaskExecutorBean() {
        new ApplicationContextRunner()
                .withPropertyValues(
                        "app.chat-service.url=" + CHAT_URL,
                        "app.internal.service-key=" + INTERNAL_KEY
                )
                .withUserConfiguration(OrderDeliveryChatClient.class)
                .run(ctx -> assertNotNull(ctx.getBean(OrderDeliveryChatClient.class)));

        new ApplicationContextRunner()
                .withPropertyValues(
                        "app.chat-service.url=" + CHAT_URL,
                        "app.internal.service-key=" + INTERNAL_KEY
                )
                .withUserConfiguration(TaskExecutorConfig.class, OrderDeliveryChatClient.class)
                .run(ctx -> assertNotNull(ctx.getBean(OrderDeliveryChatClient.class)));
    }

    @Configuration
    static class TaskExecutorConfig {
        @Bean
        Executor taskExecutor() {
            return Runnable::run;
        }
    }
}
