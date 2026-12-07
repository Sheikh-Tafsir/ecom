package com.example.ecom.common.config;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.LoggerContext;
import ch.qos.logback.classic.spi.LoggingEvent;
import ch.qos.logback.classic.util.LogbackMDCAdapter;
import com.example.ecom.cms.banner.dto.BannerResponse;
import com.example.ecom.cms.blogs.dto.BlogResponse;
import com.example.ecom.cms.blogs.enums.BlogPostStatus;
import com.example.ecom.cms.blogs.model.Blogs;
import com.example.ecom.cms.faq.dto.FaqResponse;
import com.example.ecom.common.serializer.PageImplJacksonSerializer;
import com.example.ecom.product.category.model.Category;
import net.logstash.logback.encoder.LogstashEncoder;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.serializer.RedisSerializer;
import org.springframework.data.redis.serializer.SerializationException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JacksonAndRedisSerializationTest {

    @Test
    @DisplayName("RedisSerializer round-trips Instant ISO-8601 and PageImplJacksonSerializer under Jackson 3")
    void redisSerializer_roundTripsInstantAndPageImpl() {
        RedisSerializer<Object> serializer = new RedisConfig().redisSerializer();

        Instant now = Instant.parse("2026-12-07T07:00:00Z");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("timestamp", now);
        PageImplJacksonSerializer<Map<String, Object>> page =
                new PageImplJacksonSerializer<>(List.of(payload), PageRequest.of(0, 10), 1L);

        byte[] bytes = serializer.serialize(page);
        assertNotNull(bytes);
        String json = new String(bytes, StandardCharsets.UTF_8);
        assertTrue(json.contains("\"2026-12-07T07:00:00Z\""), () -> "Expected ISO-8601 timestamp in: " + json);

        Object restored = serializer.deserialize(bytes);
        PageImplJacksonSerializer<?> restoredPage = assertInstanceOf(PageImplJacksonSerializer.class, restored);
        assertEquals(1, restoredPage.getContent().size());
        Map<?, ?> restoredEntry = assertInstanceOf(Map.class, restoredPage.getContent().get(0));
        assertEquals(now, restoredEntry.get("timestamp"));
    }

    @Test
    @DisplayName("RedisSerializer round-trips cached record DTOs, BlogResponse, and Category entity")
    void redisSerializer_roundTripsCachedDtosAndRecords() {
        RedisSerializer<Object> serializer = new RedisConfig().redisSerializer();

        List<BannerResponse> banners = new ArrayList<>(List.of(
                new BannerResponse(UUID.randomUUID(), "Hero", "Sub", "/img.png", "/shop", 1, true)
        ));
        byte[] bannerBytes = serializer.serialize(banners);
        List<?> restoredBanners = assertInstanceOf(List.class, serializer.deserialize(bannerBytes));
        BannerResponse restoredBanner = assertInstanceOf(BannerResponse.class, restoredBanners.get(0));
        assertEquals("Hero", restoredBanner.title());

        List<FaqResponse> faqs = new ArrayList<>(List.of(
                new FaqResponse(UUID.randomUUID(), "Q?", "A.", 1)
        ));
        List<?> restoredFaqs = assertInstanceOf(List.class, serializer.deserialize(serializer.serialize(faqs)));
        FaqResponse restoredFaq = assertInstanceOf(FaqResponse.class, restoredFaqs.get(0));
        assertEquals("Q?", restoredFaq.question());

        Blogs post = new Blogs();
        post.setId(UUID.randomUUID());
        post.setTitle("hello");
        post.setContent("body");
        post.setAuthor("Alice");
        post.setStatus(BlogPostStatus.PUBLISHED);
        Instant publishedAt = Instant.parse("2026-12-07T07:10:00Z");
        post.setPublishedAt(publishedAt);
        BlogResponse blog = new BlogResponse(post);
        BlogResponse restoredBlog = assertInstanceOf(BlogResponse.class, serializer.deserialize(serializer.serialize(blog)));
        assertEquals(publishedAt, restoredBlog.getPublishedAt());

        Category category = new Category(UUID.randomUUID(), "Electronics", publishedAt);
        List<Category> cats = new ArrayList<>(List.of(category));
        List<?> restoredCats = assertInstanceOf(List.class, serializer.deserialize(serializer.serialize(cats)));
        Category restoredCat = assertInstanceOf(Category.class, restoredCats.get(0));
        assertEquals("Electronics", restoredCat.getName());
        assertEquals(publishedAt, restoredCat.getCreatedAt());
    }

    @Test
    @DisplayName("RedisSerializer blocks disallowed polymorphic root and nested gadget types")
    void redisSerializer_rejectsDisallowedGadgetTypes() {
        RedisSerializer<Object> serializer = new RedisConfig().redisSerializer();

        byte[] rootGadget = "{\"@class\":\"java.lang.ProcessBuilder\"}".getBytes(StandardCharsets.UTF_8);
        assertThrows(SerializationException.class, () -> serializer.deserialize(rootGadget));

        byte[] nestedGadget = (
                "{\"@class\":\"java.util.LinkedHashMap\"," +
                "\"x\":{\"@class\":\"java.lang.Thread\",\"name\":\"pwn\"}}"
        ).getBytes(StandardCharsets.UTF_8);
        assertThrows(SerializationException.class, () -> serializer.deserialize(nestedGadget));

        byte[] javaxGadget = "{\"@class\":\"javax.script.ScriptEngineManager\"}".getBytes(StandardCharsets.UTF_8);
        assertThrows(SerializationException.class, () -> serializer.deserialize(javaxGadget));
    }

    @Test
    @DisplayName("LogstashEncoder initializes and encodes JSON log events with Jackson 3")
    void logstashEncoder_encodesLogEvent() {
        LoggerContext context = new LoggerContext();
        context.setMDCAdapter(new LogbackMDCAdapter());
        LogstashEncoder encoder = new LogstashEncoder();
        encoder.setContext(context);
        encoder.start();
        try {
            Logger logger = context.getLogger(JacksonAndRedisSerializationTest.class);
            LoggingEvent event = new LoggingEvent(
                    Logger.FQCN,
                    logger,
                    Level.INFO,
                    "Boot 4 logstash check",
                    null,
                    null
            );
            byte[] encoded = encoder.encode(event);
            String json = new String(encoded, StandardCharsets.UTF_8);
            assertTrue(json.contains("\"message\":\"Boot 4 logstash check\""), () -> "Unexpected JSON log: " + json);
        } finally {
            encoder.stop();
        }
    }
}
