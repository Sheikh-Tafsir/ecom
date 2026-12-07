package com.example.ecom.common.serializer;

import tools.jackson.core.JacksonException;
import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.deser.jdk.StringDeserializer;
import tools.jackson.databind.deser.std.StdScalarDeserializer;

/**
 * {@link StringTrimmerDeserializer} trims empty spaces from @RequestParam, @PathVariable, @ModelAttribute
 * and form submissions (application/x-www-form-urlencoded)
 */
public class StringTrimmerDeserializer extends StdScalarDeserializer<String> {

    public StringTrimmerDeserializer() {
        super(String.class);
    }

    @Override
    public String deserialize(JsonParser p, DeserializationContext ctxt) throws JacksonException {
        String value = StringDeserializer.instance.deserialize(p, ctxt);
        return value == null ? null : value.trim();
    }
}
