import { describe, expect, it } from 'vitest';
import { translate } from './i18n';

describe('medication translations', () => {
    it('renders English interpolation', () => {
        expect(translate('en-US', 'medications.dosePlaceholder', { unit: 'mg' })).toBe('Dose (mg)');
    });

    it('renders Brazilian Portuguese medication copy', () => {
        expect(translate('pt-BR', 'medications.title')).toBe('Medicamentos');
    });
});
