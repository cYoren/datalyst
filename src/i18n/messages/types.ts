/** Flat message catalog: dot-separated keys, one string per key. */
export type Messages = Record<string, string>;

/** Values accepted by `{placeholder}` interpolation. */
export type TVars = Record<string, string | number>;

/**
 * One area file holds the English source and the Brazilian Portuguese
 * translation together, so a key can never be added without its pair in the
 * same review. `messages.test.ts` checks the two key sets still match.
 */
export interface AreaMessages {
  en: Messages;
  'pt-BR': Messages;
}
