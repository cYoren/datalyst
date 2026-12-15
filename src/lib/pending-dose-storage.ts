const prefix = (ownerId: string) => `datalyst.pending-dose.v2.${encodeURIComponent(ownerId)}.`;
export const pendingDoseRedactionSignal = 'datalyst.pending-dose.redact.v1';
export const pendingDoseRedactionVersionKey = (ownerId: string) => `datalyst.pending-dose.redact.v2.${encodeURIComponent(ownerId)}`;
export const pendingDoseKey = (ownerId: string, medicationId: string) => `${prefix(ownerId)}${encodeURIComponent(medicationId)}`;
const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function removePendingDoseIfUnchanged(storage: Storage, key: string, expected: string): void {
    if (storage.getItem(key) !== expected) throw new Error('Pending dose changed');
    storage.removeItem(key);
}

export function conflictingPendingDoses(storage: Storage, ownerId: string, medicationId: string): Array<{ key: string; raw: string; requestId: string | null }> | null {
    const keys = [pendingDoseKey(ownerId, medicationId), `datalyst.pending-dose.v1.${medicationId}`];
    const values = keys.map(key => storage.getItem(key));
    if (!values[0] || !values[1] || values[0] === values[1]) return null;
    return values.map((raw, index) => {
        const parsed = JSON.parse(raw!);
        const keyless = parsed?.redacted === true && parsed.requestId === undefined;
        if (!keyless && (typeof parsed?.requestId !== 'string' || !requestIdPattern.test(parsed.requestId) || (parsed.redacted !== true && parsed.medicationId !== medicationId))) throw new Error('Unresolvable pending dose');
        return { key: keys[index], raw: raw!, requestId: keyless ? null : parsed.requestId };
    });
}

/** Signal other tabs without putting dose data in shared storage. */
export function signalPendingDoseRedaction(ownerId: string): void {
    if (!ownerId) return;
    let nonce: string;
    try { nonce = crypto.randomUUID(); } catch { return; }
    try { localStorage.setItem(pendingDoseRedactionVersionKey(ownerId), nonce); } catch { /* Fall back to the transient signal. */ }
    try {
        localStorage.setItem(pendingDoseRedactionSignal, JSON.stringify({ ownerId, nonce }));
        localStorage.removeItem(pendingDoseRedactionSignal);
    } catch { /* Other tabs cannot be reached when shared storage is unavailable. */ }
}

/** Acknowledge only after every owned marker has been redacted. */
export function applyPendingDoseRedactionVersion(shared: Storage, tab: Storage, ownerId: string, medicationIds: string[]): boolean {
    const key = pendingDoseRedactionVersionKey(ownerId);
    const version = shared.getItem(key);
    if (!version || tab.getItem(key) === version) return false;
    redactPendingDoses(tab, ownerId, medicationIds);
    tab.setItem(key, version);
    return true;
}

/** Preserve an uncertain write created by the earlier preview before allowing new writes. */
export function readPendingDose(storage: Storage, ownerId: string, medicationId: string): string | null {
    const key = pendingDoseKey(ownerId, medicationId);
    const legacyKey = `datalyst.pending-dose.v1.${medicationId}`;
    const current = storage.getItem(key);
    const legacy = storage.getItem(legacyKey);
    if (current && legacy && current !== legacy) throw new Error('Conflicting pending doses');
    if (legacy) {
        const parsed = JSON.parse(legacy);
        if (parsed.redacted !== true && (parsed.medicationId !== medicationId || typeof parsed.requestId !== 'string' || !parsed.values)) {
            throw new Error('Invalid pending dose');
        }
        if (!current) storage.setItem(key, legacy);
        storage.removeItem(legacyKey);
    }
    return current ?? legacy;
}

/** Remove one account's health details while retaining warnings for uncertain writes. */
export function redactPendingDoses(storage: Storage, ownerId: string, ownedMedicationIds: string[] = []): number {
    if (!ownerId) return 0;
    const keys: string[] = [];
    const ownedLegacyKeys = new Set(ownedMedicationIds.map(id => `datalyst.pending-dose.v1.${id}`));
    for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (key && (key.startsWith(prefix(ownerId)) || ownedLegacyKeys.has(key))) keys.push(key);
    }
    for (const key of keys) {
        // Keep only a valid opaque request key so a future server-side recovery
        // barrier can resolve an uncertain write without retaining health details.
        let requestId: string | undefined;
        try {
            const parsed = JSON.parse(storage.getItem(key) ?? 'null');
            if (typeof parsed?.requestId === 'string' && requestIdPattern.test(parsed.requestId)) {
                requestId = parsed.requestId;
            }
        } catch { /* Malformed data is redacted without a recovery key. */ }
        storage.setItem(key, JSON.stringify(requestId ? { redacted: true, requestId } : { redacted: true }));
    }
    return keys.length;
}
