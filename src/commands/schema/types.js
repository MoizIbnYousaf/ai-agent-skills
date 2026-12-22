export function stringSchema(description = null, extra = {}) {
  return {
    type: 'string',
    ...(description ? { description } : {}),
    ...extra,
  };
}

export function booleanSchema(description = null, extra = {}) {
  return {
    type: 'boolean',
    ...(description ? { description } : {}),
    ...extra,
  };
}

export function integerSchema(description = null, extra = {}) {
  return {
    type: 'integer',
    ...(description ? { description } : {}),
    ...extra,
  };
}

export function enumSchema(values, description = null, extra = {}) {
  return {
    type: 'string',
    enum: values,
    ...(description ? { description } : {}),
    ...extra,
  };
}

export function arraySchema(items, description = null, extra = {}) {
  return {
    type: 'array',
    items,
    ...(description ? { description } : {}),
    ...extra,
  };
}

/** Every property is required unless a shorter list is given. */
export function objectSchema(properties, required = Object.keys(properties), description = null, extra = {}) {
  return {
    type: 'object',
    properties,
    required,
    additionalProperties: false,
    ...(description ? { description } : {}),
    ...extra,
  };
}

export function oneOfSchema(variants, description = null, extra = {}) {
  return {
    oneOf: variants,
    ...(description ? { description } : {}),
    ...extra,
  };
}

export function nullableSchema(schema) {
  return {
    ...schema,
    nullable: true,
  };
}
