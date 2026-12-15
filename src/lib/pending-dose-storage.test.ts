import { describe, expect, it } from 'vitest';
import { applyPendingDoseRedactionVersion, pendingDoseKey, pendingDoseRedactionVersionKey, readPendingDose, redactPendingDoses, removePendingDoseIfUnchanged } from './pending-dose-storage';

describe('pending dose privacy', () => {
    it('replays unseen account signals once, after redacting owned legacy data', () => {
        sessionStorage.clear(); localStorage.clear();
        const key = pendingDoseRedactionVersionKey('owner');
        const legacy = 'datalyst.pending-dose.v1.a';
        localStorage.setItem(key, 'version-1');
        sessionStorage.setItem(legacy, JSON.stringify({ requestId: '123e4567-e89b-42d3-a456-426614174000', values: { amount: 1 } }));
        sessionStorage.setItem('datalyst.pending-dose.v1.other', 'keep');
        expect(applyPendingDoseRedactionVersion(localStorage, sessionStorage, 'owner', ['a'])).toBe(true);
        expect(JSON.parse(sessionStorage.getItem(legacy)!)).toEqual({ redacted: true, requestId: '123e4567-e89b-42d3-a456-426614174000' });
        expect(sessionStorage.getItem('datalyst.pending-dose.v1.other')).toBe('keep');
        expect(applyPendingDoseRedactionVersion(localStorage, sessionStorage, 'owner', ['a'])).toBe(false);
        localStorage.setItem(key, 'version-2');
        expect(applyPendingDoseRedactionVersion(localStorage, sessionStorage, 'owner', ['a'])).toBe(true);
    });

    it('does not acknowledge a signal if redaction fails', () => {
        sessionStorage.clear(); localStorage.clear();
        const signal = pendingDoseRedactionVersionKey('owner');
        const legacy = 'datalyst.pending-dose.v1.a';
        localStorage.setItem(signal, 'version-1');
        sessionStorage.setItem(legacy, 'sensitive');
        const failing = {
            get length() { return sessionStorage.length; },
            key: (index: number) => sessionStorage.key(index),
            getItem: (key: string) => sessionStorage.getItem(key),
            setItem: () => { throw new Error('storage unavailable'); },
        } as unknown as Storage;
        expect(() => applyPendingDoseRedactionVersion(localStorage, failing, 'owner', ['a'])).toThrow('storage unavailable');
        expect(sessionStorage.getItem(signal)).toBeNull();
        expect(sessionStorage.getItem(legacy)).toBe('sensitive');
    });
    it('never removes a marker replaced while a response was in flight', () => {
        sessionStorage.clear();
        const key = pendingDoseKey('owner', 'a');
        sessionStorage.setItem(key, 'new marker');
        expect(() => removePendingDoseIfUnchanged(sessionStorage, key, 'old marker')).toThrow('Pending dose changed');
        expect(sessionStorage.getItem(key)).toBe('new marker');
        removePendingDoseIfUnchanged(sessionStorage, key, 'new marker');
        expect(sessionStorage.getItem(key)).toBeNull();
    });
    it('preserves a legacy uncertain write across the account-key upgrade', () => {
        sessionStorage.clear();
        const payload = JSON.stringify({ medicationId: 'a', requestId: 'request', values: { amount: 10 } });
        sessionStorage.setItem('datalyst.pending-dose.v1.a', payload);
        expect(readPendingDose(sessionStorage, 'owner', 'a')).toBe(payload);
        expect(sessionStorage.getItem(pendingDoseKey('owner', 'a'))).toBe(payload);
        expect(sessionStorage.getItem('datalyst.pending-dose.v1.a')).toBeNull();
    });

    it('blocks conflicting legacy and current writes without deleting either', () => {
        sessionStorage.clear();
        sessionStorage.setItem('datalyst.pending-dose.v1.a', 'legacy');
        sessionStorage.setItem(pendingDoseKey('owner', 'a'), 'current');
        expect(() => readPendingDose(sessionStorage, 'owner', 'a')).toThrow('Conflicting pending doses');
        expect(sessionStorage.getItem('datalyst.pending-dose.v1.a')).toBe('legacy');
        expect(sessionStorage.getItem(pendingDoseKey('owner', 'a'))).toBe('current');
    });

    it('retains the legacy request when the new key cannot be stored', () => {
        sessionStorage.clear();
        const payload = JSON.stringify({ medicationId: 'a', requestId: 'request', values: {} });
        sessionStorage.setItem('datalyst.pending-dose.v1.a', payload);
        const storage = {
            getItem: (key: string) => sessionStorage.getItem(key),
            setItem: () => { throw new Error('storage unavailable'); },
            removeItem: (key: string) => sessionStorage.removeItem(key),
        } as unknown as Storage;
        expect(() => readPendingDose(storage, 'owner', 'a')).toThrow('storage unavailable');
        expect(sessionStorage.getItem('datalyst.pending-dose.v1.a')).toBe(payload);
    });
    it('redacts only the selected account, including malformed payloads', () => {
        sessionStorage.clear();
        sessionStorage.setItem(pendingDoseKey('owner', 'a'), JSON.stringify({ medicationId: 'a', values: { amount: 10 } }));
        sessionStorage.setItem(pendingDoseKey('owner', 'b'), 'malformed health data');
        sessionStorage.setItem(pendingDoseKey('other', 'a'), 'other account');
        sessionStorage.setItem('other', 'keep');
        redactPendingDoses(sessionStorage, 'owner');
        expect(sessionStorage.getItem(pendingDoseKey('owner', 'a'))).toBe('{"redacted":true}');
        expect(sessionStorage.getItem(pendingDoseKey('owner', 'b'))).toBe('{"redacted":true}');
        expect(sessionStorage.getItem(pendingDoseKey('other', 'a'))).toBe('other account');
        expect(sessionStorage.getItem('other')).toBe('keep');
    });

    it('keeps only the opaque request key across repeated redactions', () => {
        sessionStorage.clear();
        const key = pendingDoseKey('owner', 'a');
        const requestId = '123e4567-e89b-42d3-a456-426614174000';
        sessionStorage.setItem(key, JSON.stringify({ medicationId: 'a', requestId, values: { amount: 10, unit: 'tablet' } }));
        redactPendingDoses(sessionStorage, 'owner');
        expect(JSON.parse(sessionStorage.getItem(key)!)).toEqual({ redacted: true, requestId });
        redactPendingDoses(sessionStorage, 'owner');
        expect(JSON.parse(sessionStorage.getItem(key)!)).toEqual({ redacted: true, requestId });
    });

    it('does not preserve malformed request keys', () => {
        sessionStorage.clear();
        const key = pendingDoseKey('owner', 'a');
        sessionStorage.setItem(key, JSON.stringify({ requestId: 'health details', values: { amount: 10 } }));
        redactPendingDoses(sessionStorage, 'owner');
        expect(JSON.parse(sessionStorage.getItem(key)!)).toEqual({ redacted: true });
    });

    it('redacts conflicting legacy entries for owned medications without merging request keys', () => {
        sessionStorage.clear();
        const current = pendingDoseKey('owner', 'a');
        const legacy = 'datalyst.pending-dose.v1.a';
        const first = '123e4567-e89b-42d3-a456-426614174000';
        const second = '223e4567-e89b-42d3-a456-426614174000';
        sessionStorage.setItem(current, JSON.stringify({ requestId: first, values: { amount: 1 } }));
        sessionStorage.setItem(legacy, JSON.stringify({ requestId: second, values: { amount: 2 } }));
        sessionStorage.setItem('datalyst.pending-dose.v1.other', 'other account data');
        redactPendingDoses(sessionStorage, 'owner', ['a']);
        expect(JSON.parse(sessionStorage.getItem(current)!)).toEqual({ redacted: true, requestId: first });
        expect(JSON.parse(sessionStorage.getItem(legacy)!)).toEqual({ redacted: true, requestId: second });
        expect(sessionStorage.getItem('datalyst.pending-dose.v1.other')).toBe('other account data');
        expect(() => readPendingDose(sessionStorage, 'owner', 'a')).toThrow('Conflicting pending doses');
    });
});
