import type { Translate } from '@/i18n/translate';
import { dataInventory, type StoredThing } from './data-inventory';

/**
 * The inventory rows in the request language. `dataInventory()` remains the
 * canonical English list (tests and machine readers use it); this wrapper only
 * swaps the four prose fields for their message-catalog keys.
 */
export function dataInventoryLocalized(t: Translate): StoredThing[] {
    return dataInventory().map((thing) => ({
        ...thing,
        name: t(`settings.inventory.${thing.id}.name`),
        what: t(`settings.inventory.${thing.id}.what`),
        why: t(`settings.inventory.${thing.id}.why`),
        where: t(`settings.inventory.${thing.id}.where`),
    }));
}

export function inventoryPromise(t: Translate): string {
    return t('settings.inventoryPromise');
}
