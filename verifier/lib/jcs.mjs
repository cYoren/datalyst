/**
 * RFC 8785 JSON Canonicalization Scheme (JCS), reimplemented from the RFC.
 *
 * Rules this implementation enforces:
 * - strings must be well-formed Unicode (no lone UTF-16 surrogates) and are
 *   escaped exactly as ECMAScript JSON.stringify does (RFC 8785 section 3.2.2.2);
 * - numbers are finite and use the ECMAScript Number::toString form, which is
 *   what RFC 8785 requires for IEEE-754 doubles;
 * - object keys are sorted by UTF-16 code units;
 * - only null, booleans, finite numbers, strings, arrays and plain objects are
 *   accepted. Arrays keep their order.
 *
 * JCS never normalizes Unicode. Datalyst normalizes strings to NFC before it
 * builds a record; the verifier hashes the bytes it was given, so a record
 * that is not in the exact form that was committed fails to reproduce its
 * commitment.
 */

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function wellFormed(value) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      index += 1;
      const next = value.charCodeAt(index);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return false;
    }
  }
  return true;
}

function serialize(value) {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) throw new Error('JCS cannot encode a non-finite number');
      if (Number.isInteger(value) && !Number.isSafeInteger(value)) throw new Error('JCS cannot encode an unsafe integer');
      return JSON.stringify(value);
    case 'string':
      if (!wellFormed(value)) throw new Error('JCS cannot encode a lone UTF-16 surrogate');
      return JSON.stringify(value);
    case 'object':
      break;
    default:
      throw new Error(`JCS cannot encode a ${typeof value}`);
  }
  if (Array.isArray(value)) {
    return `[${value.map(item => serialize(item)).join(',')}]`;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error('JCS only encodes plain objects');
  }
  const keys = Object.keys(value).sort();
  const parts = [];
  for (const key of keys) {
    if (!wellFormed(key)) throw new Error('JCS cannot encode a lone UTF-16 surrogate in a key');
    const child = value[key];
    if (child === undefined) throw new Error('JCS cannot encode undefined');
    if (hasOwn(value, key)) parts.push(`${JSON.stringify(key)}:${serialize(child)}`);
  }
  return `{${parts.join(',')}}`;
}

/** Canonical JSON text (UTF-8 when handed to a hash). Throws on non-JSON input. */
export function canonicalJson(value) {
  return serialize(value);
}

export { wellFormed };
