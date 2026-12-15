/** Resolve a local minute without guessing which occurrence of a repeated time was intended. */
export function doseTimeCandidates(local: string, zone: string): string[] {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return [];
    const wall = Date.parse(`${local}:00Z`);
    if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 16) !== local) return [];
    try {
        const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset' });
        const offsets = new Set<string>();
        // Sample both sides of nearby transitions. Verification below rejects gaps.
        for (let hours = -48; hours <= 48; hours += 6) {
            const label = formatter.formatToParts(new Date(wall + hours * 3_600_000)).find(p => p.type === 'timeZoneName')?.value;
            if (label === 'GMT') offsets.add('+00:00');
            else if (label && /^GMT[+-]\d{2}:\d{2}$/.test(label)) offsets.add(label.slice(3));
        }
        return [...offsets].map(offset => `${local}:00${offset}`).filter(value => {
            const parts = formatter.formatToParts(new Date(value));
            const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value;
            return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}` === local;
        }).sort((a, b) => Date.parse(a) - Date.parse(b));
    } catch { return []; }
}
