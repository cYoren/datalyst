/**
 * JSON.parse does not see duplicate object keys. This scanner tracks object
 * keys before parsing so a bundle with repeated keys is refused instead of
 * silently keeping the last value.
 */
export function parseJsonStrict(text) {
  if (typeof text !== 'string') throw new Error('JSON input must be text');
  const stack = [];
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    if (character === '"') {
      const start = index;
      index += 1;
      while (index < text.length) {
        if (text[index] === '\\') index += 2;
        else if (text[index] === '"') { index += 1; break; }
        else index += 1;
      }
      const top = stack[stack.length - 1];
      if (top?.type === 'object' && top.expectKey) {
        const key = JSON.parse(text.slice(start, index));
        if (top.keys.has(key)) throw new Error(`duplicate JSON key ${key}`);
        top.keys.add(key);
        top.expectKey = false;
      }
      continue;
    }
    if (character === '{') {
      stack.push({ type: 'object', keys: new Set(), expectKey: true });
    } else if (character === '[') {
      stack.push({ type: 'array' });
    } else if (character === '}' || character === ']') {
      stack.pop();
    } else if (character === ',') {
      const top = stack[stack.length - 1];
      if (top?.type === 'object') top.expectKey = true;
    }
    index += 1;
  }
  return JSON.parse(text);
}
