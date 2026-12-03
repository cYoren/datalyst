import { useState } from 'react';

type MessageKey =
    | 'medications.title'
    | 'medications.description'
    | 'medications.close'
    | 'medications.add'
    | 'medications.loadError'
    | 'medications.saveError'
    | 'medications.doseError'
    | 'medications.name'
    | 'medications.genericName'
    | 'medications.halfLife'
    | 'medications.doseUnit'
    | 'medications.supplyQuantity'
    | 'medications.supplyUnit'
    | 'medications.symptomTracker'
    | 'medications.labTracker'
    | 'medications.chooseLater'
    | 'medications.save'
    | 'medications.empty'
    | 'medications.genericMissing'
    | 'medications.halfLifeMissing'
    | 'medications.estimatedHalfLife'
    | 'medications.supplyMissing'
    | 'medications.supplyValue'
    | 'medications.units'
    | 'medications.symptomResponse'
    | 'medications.labs'
    | 'medications.chooseTracker'
    | 'medications.estimatedLevel'
    | 'medications.dosePlaceholder'
    | 'medications.logDose'
    | 'medications.recentDoses'
    | 'medications.noDoses'
    | 'medications.noLinkedData'
    | 'data.medicationContext'
    | 'data.medicationDescription'
    | 'data.medications'
    | 'data.timeline'
    | 'data.compareLab'
    | 'data.addHalfLife'
    | 'data.estimatedNow';

const messages: Record<'en-US' | 'pt-BR', Record<MessageKey, string>> = {
    'en-US': {
        'medications.title': 'Medications', 'medications.description': 'Track doses, estimated levels, supply, and symptoms together.', 'medications.close': 'Close', 'medications.add': 'Add medication', 'medications.loadError': 'Could not load medications. Try again later.', 'medications.saveError': 'Could not save medication. Check the fields and try again.', 'medications.doseError': 'Could not log dose. Try again.', 'medications.name': 'Medication name', 'medications.genericName': 'Generic name', 'medications.halfLife': 'Half-life in hours', 'medications.doseUnit': 'Dose unit', 'medications.supplyQuantity': 'Supply quantity', 'medications.supplyUnit': 'Supply unit', 'medications.symptomTracker': 'Symptom tracker', 'medications.labTracker': 'Lab tracker', 'medications.chooseLater': 'Choose later', 'medications.save': 'Save medication', 'medications.empty': 'No medications yet. Add one to see dose levels and history.', 'medications.genericMissing': 'Generic name not added', 'medications.halfLifeMissing': 'Add a half-life to estimate remaining level.', 'medications.estimatedHalfLife': 'Estimated half-life: {hours} hours', 'medications.supplyMissing': 'Supply not added', 'medications.supplyValue': '{value} {unit} in supply', 'medications.units': 'units', 'medications.symptomResponse': 'Symptom response', 'medications.labs': 'Labs', 'medications.chooseTracker': 'choose a tracker', 'medications.estimatedLevel': 'Estimated level now', 'medications.dosePlaceholder': 'Dose ({unit})', 'medications.logDose': 'Log dose', 'medications.recentDoses': 'Recent doses', 'medications.noDoses': 'No doses logged.', 'medications.noLinkedData': 'No linked data yet', 'data.medicationContext': 'Medication context', 'data.medicationDescription': 'Review dose history and estimated levels beside your tracker data.', 'data.medications': 'Medications', 'data.timeline': 'Timeline', 'data.compareLab': 'Compare in Lab', 'data.addHalfLife': 'Add half-life to estimate level', 'data.estimatedNow': '{value} {unit} estimated now',
    },
    'pt-BR': {
        'medications.title': 'Medicamentos', 'medications.description': 'Acompanhe doses, níveis estimados, estoque e sintomas juntos.', 'medications.close': 'Fechar', 'medications.add': 'Adicionar medicamento', 'medications.loadError': 'Não foi possível carregar medicamentos. Tente novamente.', 'medications.saveError': 'Não foi possível salvar o medicamento. Confira os campos e tente novamente.', 'medications.doseError': 'Não foi possível registrar a dose. Tente novamente.', 'medications.name': 'Nome do medicamento', 'medications.genericName': 'Nome genérico', 'medications.halfLife': 'Meia-vida em horas', 'medications.doseUnit': 'Unidade da dose', 'medications.supplyQuantity': 'Quantidade em estoque', 'medications.supplyUnit': 'Unidade do estoque', 'medications.symptomTracker': 'Tracker de sintomas', 'medications.labTracker': 'Tracker de exames', 'medications.chooseLater': 'Escolher depois', 'medications.save': 'Salvar medicamento', 'medications.empty': 'Nenhum medicamento ainda. Adicione um para ver níveis e histórico.', 'medications.genericMissing': 'Nome genérico não informado', 'medications.halfLifeMissing': 'Adicione a meia-vida para estimar o nível restante.', 'medications.estimatedHalfLife': 'Meia-vida estimada: {hours} horas', 'medications.supplyMissing': 'Estoque não informado', 'medications.supplyValue': '{value} {unit} em estoque', 'medications.units': 'unidades', 'medications.symptomResponse': 'Resposta dos sintomas', 'medications.labs': 'Exames', 'medications.chooseTracker': 'escolha um tracker', 'medications.estimatedLevel': 'Nível estimado agora', 'medications.dosePlaceholder': 'Dose ({unit})', 'medications.logDose': 'Registrar dose', 'medications.recentDoses': 'Doses recentes', 'medications.noDoses': 'Nenhuma dose registrada.', 'medications.noLinkedData': 'Nenhum dado vinculado ainda', 'data.medicationContext': 'Contexto dos medicamentos', 'data.medicationDescription': 'Revise o histórico de doses e os níveis estimados junto dos seus dados.', 'data.medications': 'Medicamentos', 'data.timeline': 'Linha do tempo', 'data.compareLab': 'Comparar no Lab', 'data.addHalfLife': 'Adicione a meia-vida para estimar o nível', 'data.estimatedNow': '{value} {unit} estimado agora',
    },
};

function detectLocale(): 'en-US' | 'pt-BR' {
    if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('pt')) return 'pt-BR';
    return 'en-US';
}

export function useTranslations() {
    const [locale] = useState(detectLocale);
    return (key: MessageKey, values?: Record<string, string | number>) => translate(locale, key, values);
}

export function translate(locale: 'en-US' | 'pt-BR', key: MessageKey, values?: Record<string, string | number>) {
        let message = messages[locale][key];
        for (const [name, value] of Object.entries(values ?? {})) message = message.replace(`{${name}}`, String(value));
        return message;
}

export function formatAppDate(value: string) {
    return new Date(value).toLocaleDateString(detectLocale());
}
