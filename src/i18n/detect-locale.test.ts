import { describe, expect, it } from 'vitest';
import { resolveLocale } from './detect-locale';

function headers(init: Record<string, string> = {}): Headers {
  return new Headers(init);
}

describe('resolveLocale', () => {
  it('gives Brazil Brazilian Portuguese', () => {
    expect(resolveLocale({ headers: headers({ 'cf-ipcountry': 'BR' }) })).toBe('pt-BR');
  });

  it('gives every other country English, even a Portuguese browser', () => {
    expect(
      resolveLocale({
        headers: headers({ 'cf-ipcountry': 'US', 'accept-language': 'pt-BR,pt;q=0.9' }),
      }),
    ).toBe('en');
  });

  it('accepts the Vercel and generic country headers', () => {
    expect(resolveLocale({ headers: headers({ 'x-vercel-ip-country': 'br' }) })).toBe('pt-BR');
    expect(resolveLocale({ headers: headers({ 'x-country-code': 'BR' }) })).toBe('pt-BR');
  });

  it('uses Accept-Language when there is no geo header', () => {
    expect(resolveLocale({ headers: headers({ 'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8' }) })).toBe('pt-BR');
    expect(resolveLocale({ headers: headers({ 'accept-language': 'en-US,en;q=0.9' }) })).toBe('en');
  });

  it('falls back to English', () => {
    expect(resolveLocale({ headers: headers() })).toBe('en');
    expect(resolveLocale({ headers: headers({ 'cf-ipcountry': 'XX' }) })).toBe('en');
  });

  it('lets an explicit cookie win over the country', () => {
    expect(resolveLocale({ cookie: 'en', headers: headers({ 'cf-ipcountry': 'BR' }) })).toBe('en');
    expect(resolveLocale({ cookie: 'pt-BR', headers: headers({ 'cf-ipcountry': 'US' }) })).toBe('pt-BR');
  });

  it('ignores an unsupported cookie value', () => {
    expect(resolveLocale({ cookie: 'fr', headers: headers({ 'cf-ipcountry': 'BR' }) })).toBe('pt-BR');
  });
});
