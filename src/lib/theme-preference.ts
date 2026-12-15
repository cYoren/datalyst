import { cache } from 'react';
import { getUser, getUserProfile } from '@/lib/auth-utils';

/** Resolve the authenticated account's preference once per server render. */
export const getSavedTheme = cache(async (): Promise<'LIGHT' | 'DARK' | undefined> => {
    try {
        const user = await getUser();
        if (!user) return undefined;
        const profile = await getUserProfile(user.id);
        return profile?.theme === 'LIGHT' || profile?.theme === 'DARK' ? profile.theme : undefined;
    } catch (error) {
        console.error('Unable to load theme preference', error);
        return undefined;
    }
});
