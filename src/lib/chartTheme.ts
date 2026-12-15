// SVG presentation attributes inherit the shared theme tokens.
export const chart = {
    grid: 'var(--color-border)',
    axis: 'var(--color-text-tertiary)',
    teal: 'var(--color-teal)',
    /** Same colour as an `r, g, b` triple, for the canvas dot charts. */
    tealRgb: '94, 211, 181',
    violet: 'var(--color-violet)',
    amber: 'var(--color-amber)',
    coral: 'var(--color-coral)',
    surface: 'var(--color-bg-card)',
    tick: { fontSize: 11, fill: 'var(--color-text-tertiary)', fontFamily: 'var(--font-geist-mono), ui-monospace, monospace' },
    tooltip: {
        backgroundColor: 'var(--color-bg-card)',
        border: '1px solid var(--color-border-hover)',
        borderRadius: 2,
        boxShadow: 'none',
        color: 'var(--color-text-primary)',
        fontSize: 12,
    },
    tooltipCursor: { fill: 'var(--color-text-primary)', fillOpacity: 0.08 },
} as const;
