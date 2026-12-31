/** Small typed validators for untrusted JSON. Each returns a clean value or throws. */
export type Parse<T> = (value: unknown) => T;

export class InvalidValue extends Error {}

function check<T>(test: (value: unknown) => value is T): Parse<T> {
  return (value) => {
    if (!test(value)) throw new InvalidValue();
    return value;
  };
}

export const text = check((v): v is string => typeof v === 'string');
export const key = check((v): v is string => typeof v === 'string' && v !== '');
export const num = check((v): v is number => typeof v === 'number' && Number.isFinite(v));
export const bool = check((v): v is boolean => typeof v === 'boolean');
export const day = check(
  (v): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)),
);
export const timestamp = check(
  (v): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v)),
);
export const plainObject = check(
  (v): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v),
);

/** Members are record keys, so the compiler rejects a missing or extra one. */
export function oneOf<T extends string>(members: Record<T, true>): Parse<T> {
  return check((v): v is T => typeof v === 'string' && Object.hasOwn(members, v));
}

export function oneOfNumbers<T extends number>(members: Record<T, true>): Parse<T> {
  return check((v): v is T => typeof v === 'number' && Object.hasOwn(members, v));
}

export function optional<T>(parse: Parse<T>): Parse<T | undefined> {
  return (value) => (value === undefined ? undefined : parse(value));
}

export function list<T>(parse: Parse<T>): Parse<T[]> {
  return (value) => {
    if (!Array.isArray(value)) throw new InvalidValue();
    return value.map(parse);
  };
}

/** Unknown fields are dropped. The compiler requires a validator for every field of `T`. */
export function object<T extends object>(shape: { [K in keyof T]-?: Parse<T[K]> }): Parse<T> {
  const fields = Object.entries(shape) as [string, Parse<unknown>][];
  return (value) => {
    const source = plainObject(value);
    const result: Record<string, unknown> = {};
    for (const [name, parse] of fields) {
      const parsed = parse(Object.hasOwn(source, name) ? source[name] : undefined);
      if (parsed !== undefined) result[name] = parsed;
    }
    return result as T;
  };
}

/** Object whose keys are data, such as muscle or knob names. */
export function record<K extends string, V>(parseKey: Parse<K>, parseValue: Parse<V>): Parse<Record<K, V>> {
  return (value) =>
    Object.fromEntries(
      Object.entries(plainObject(value)).map(([k, v]) => [parseKey(k), parseValue(v)]),
    ) as Record<K, V>;
}
