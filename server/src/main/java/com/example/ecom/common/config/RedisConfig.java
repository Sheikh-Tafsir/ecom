package com.example.ecom.common.config;

import com.example.ecom.common.serializer.PageImplJacksonSerializer;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.data.redis.autoconfigure.DataRedisProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.serializer.GenericJacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializer;
import org.springframework.data.redis.serializer.SerializationException;
import org.springframework.data.redis.serializer.StringRedisSerializer;
import redis.clients.jedis.JedisPool;
import redis.clients.jedis.JedisPoolConfig;
import tools.jackson.databind.DefaultTyping;
import tools.jackson.databind.JavaType;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.cfg.DateTimeFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.jsontype.BasicPolymorphicTypeValidator;
import tools.jackson.databind.jsontype.PolymorphicTypeValidator;

import java.io.IOException;
import java.util.Collection;
import java.util.Date;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Configuration
@ConditionalOnProperty(name = "app.cache.strategy", havingValue = "redis", matchIfMissing = true)
public class RedisConfig {

    @Bean
    public JedisPool jedisPool(DataRedisProperties properties) {
        JedisPoolConfig poolConfig = new JedisPoolConfig();
        poolConfig.setJmxEnabled(false);
        String password = (properties.getPassword() != null && !properties.getPassword().isEmpty())
                ? properties.getPassword()
                : null;
        return new JedisPool(poolConfig, properties.getHost(), properties.getPort(), 2000, password);
    }

    @Bean
    public RedisSerializer<Object> redisSerializer() {
        PolymorphicTypeValidator ptv = BasicPolymorphicTypeValidator.builder()
                .allowIfSubType((ctxt, clazz) -> isAllowedCacheType(clazz))
                .allowIfSubTypeIsArray()
                .build();

        ObjectMapper objectMapper = JsonMapper.builder()
                .disable(DateTimeFeature.WRITE_DATES_AS_TIMESTAMPS)
                .addMixIn(PageImpl.class, PageImplJacksonSerializer.class)
                .activateDefaultTyping(
                        ptv,
                        DefaultTyping.NON_FINAL_AND_RECORDS,
                        JsonTypeInfo.As.PROPERTY
                )
                .build();

        return new GenericJacksonJsonRedisSerializer(objectMapper) {
            @Override
            protected JavaType resolveType(byte[] source, Class<?> type) throws IOException {
                JavaType resolved = super.resolveType(source, type);
                validateResolvedType(resolved);
                return resolved;
            }
        };
    }

    private static void validateResolvedType(JavaType type) {
        if (type == null) {
            return;
        }
        Class<?> rawClass = type.getRawClass();
        if (rawClass != Object.class && !isAllowedCacheType(rawClass)) {
            throw new SerializationException("Disallowed Redis cache type: " + rawClass.getName());
        }
        if (type.getKeyType() != null) {
            validateResolvedType(type.getKeyType());
        }
        if (type.getContentType() != null) {
            validateResolvedType(type.getContentType());
        }
    }

    static boolean isAllowedCacheType(Class<?> clazz) {
        if (clazz == null) {
            return false;
        }
        if (clazz.isArray()) {
            return isAllowedCacheType(clazz.getComponentType());
        }
        if (clazz.isPrimitive()
                || clazz == String.class
                || clazz == Boolean.class
                || clazz == Character.class
                || Number.class.isAssignableFrom(clazz)
                || UUID.class == clazz
                || Date.class == clazz
                || Locale.class == clazz
                || Collection.class.isAssignableFrom(clazz)
                || Map.class.isAssignableFrom(clazz)) {
            return true;
        }
        String name = clazz.getName();
        return name.startsWith("com.example.ecom.")
                || name.startsWith("java.time.")
                || name.startsWith("java.math.")
                || name.startsWith("org.springframework.data.domain.");
    }

    @Bean
    public RedisTemplate<String, Object> redisTemplate(RedisConnectionFactory connectionFactory, RedisSerializer<Object> redisSerializer) {
        RedisTemplate<String, Object> template = new RedisTemplate<>();
        template.setConnectionFactory(connectionFactory);

        template.setKeySerializer(new StringRedisSerializer());
        template.setHashKeySerializer(new StringRedisSerializer());
        template.setValueSerializer(redisSerializer);
        template.setHashValueSerializer(redisSerializer);

        template.afterPropertiesSet();
        return template;
    }

    @Bean
    public StringRedisTemplate stringRedisTemplate(RedisConnectionFactory connectionFactory) {
        return new StringRedisTemplate(connectionFactory);
    }
}
