import { describe, expect, it, vi } from 'vitest';

// Capacitor's plugin object answers every property with a method, `then` included, and an
// unknown method rejects. Returning such a proxy from an async function made it a thenable.
const schedule = vi.fn(async () => undefined);
const plugin = new Proxy({}, {
    get: (_, prop) => {
        if (prop === 'getPending') return async () => ({ notifications: [] });
        if (prop === 'requestPermissions') return async () => ({ display: 'granted' });
        if (prop === 'schedule') return schedule;
        return () => Promise.reject(new Error(`"LocalNotifications.${String(prop)}()" is not implemented on ios`));
    },
});

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true } }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }));

import { remindersSupported, setReminder } from './reminders';

describe('reminders on a native shell', () => {
    it('settles and schedules instead of adopting the plugin as a promise', async () => {
        const rejections: unknown[] = [];
        const onRejection = (e: unknown) => rejections.push(e);
        process.on('unhandledRejection', onRejection);
        try {
            await expect(remindersSupported()).resolves.toBe(true);
            await expect(setReminder({ enabled: true, time: '20:00', count: 3 } as never)).resolves.toBe(true);
            expect(schedule).toHaveBeenCalledOnce();
            await new Promise((r) => setTimeout(r, 0));
            expect(rejections).toEqual([]);
        } finally {
            process.off('unhandledRejection', onRejection);
        }
    }, 2000);
});
