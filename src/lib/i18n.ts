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
    | 'data.estimatedNow'
    | 'timeline.title'
    | 'timeline.description'
    | 'timeline.loading'
    | 'timeline.empty'
    | 'timeline.trackerEntry'
    | 'calendar.activity'
    | 'calendar.chooseDate'
    | 'calendar.previous'
    | 'calendar.next'
    | 'calendar.records'
    | 'calendar.record'
    | 'calendar.addRecords'
    | 'calendar.openDate'
    | 'calendar.activeDays'
    | 'calendar.currentStreak'
    | 'calendar.bestStreak'
    | 'quick.actions'
    | 'quick.logAnotherDate'
    | 'quick.createTracker'
    | 'quick.ownWords'
    | 'quick.placeholder'
    | 'quick.stopDictation'
    | 'quick.dictate'
    | 'quick.readLog'
    | 'quick.consent'
    | 'quick.allow'
    | 'quick.aiProvider'
    | 'quick.budget'
    | 'quick.rateLimited'
    | 'quick.disabled'
    | 'quick.consentRequired'
    | 'quick.unavailable'
    | 'quick.nothingMatched'
    | 'quick.skipped'
    | 'quick.logged'
    | 'quick.loggedPartial'
    | 'quick.remove'
    | 'quick.logIt'
    | 'quick.logAll'
    | 'quick.cancel'
    | 'quick.yes'
    | 'quick.no'
    | 'quick.scale';

const messages: Record<'en-US' | 'pt-BR', Record<MessageKey, string>> = {
    'en-US': {
        'medications.title': 'Medications', 'medications.description': 'Track doses, estimated levels, supply, and symptoms together.', 'medications.close': 'Close', 'medications.add': 'Add medication', 'medications.loadError': 'Could not load medications. Try again later.', 'medications.saveError': 'Could not save medication. Check the fields and try again.', 'medications.doseError': 'Could not log dose. Try again.', 'medications.name': 'Medication name', 'medications.genericName': 'Generic name', 'medications.halfLife': 'Half-life in hours', 'medications.doseUnit': 'Dose unit', 'medications.supplyQuantity': 'Supply quantity', 'medications.supplyUnit': 'Supply unit', 'medications.symptomTracker': 'Symptom tracker', 'medications.labTracker': 'Lab tracker', 'medications.chooseLater': 'Choose later', 'medications.save': 'Save medication', 'medications.empty': 'No medications yet. Add one to see dose levels and history.', 'medications.genericMissing': 'Generic name not added', 'medications.halfLifeMissing': 'Add a half-life to estimate remaining level.', 'medications.estimatedHalfLife': 'Estimated half-life: {hours} hours', 'medications.supplyMissing': 'Supply not added', 'medications.supplyValue': '{value} {unit} in supply', 'medications.units': 'units', 'medications.symptomResponse': 'Symptom response', 'medications.labs': 'Labs', 'medications.chooseTracker': 'choose a tracker', 'medications.estimatedLevel': 'Estimated level now', 'medications.dosePlaceholder': 'Dose ({unit})', 'medications.logDose': 'Log dose', 'medications.recentDoses': 'Recent doses', 'medications.noDoses': 'No doses logged.', 'medications.noLinkedData': 'No linked data yet', 'data.medicationContext': 'Medication context', 'data.medicationDescription': 'Review dose history and estimated levels beside your tracker data.', 'data.medications': 'Medications', 'data.timeline': 'Timeline', 'data.compareLab': 'Compare in Lab', 'data.addHalfLife': 'Add half-life to estimate level', 'data.estimatedNow': '{value} {unit} estimated now', 'timeline.title': 'Timeline', 'timeline.description': 'One chronological view of tracker entries and medication doses.', 'timeline.loading': 'Loading timeline…', 'timeline.empty': 'No records yet.', 'timeline.trackerEntry': 'Tracker entry', 'calendar.activity': 'Check-in activity', 'calendar.chooseDate': 'Choose any date to open its records.', 'calendar.previous': 'Previous week', 'calendar.next': 'Next week', 'calendar.records': '{count} records', 'calendar.record': '{count} record', 'calendar.addRecords': 'Add records', 'calendar.openDate': 'Open date', 'calendar.activeDays': 'Active days', 'calendar.currentStreak': 'Current streak', 'calendar.bestStreak': 'Best streak', 'quick.actions': 'Quick actions', 'quick.logAnotherDate': 'Log another date', 'quick.createTracker': 'Create tracker', 'quick.ownWords': 'Log in your own words', 'quick.placeholder': 'Slept 7h, two coffees, headache 4 after lunch', 'quick.stopDictation': 'Stop dictation', 'quick.dictate': 'Dictate', 'quick.readLog': 'Read my log', 'quick.consent': 'Quick log sends what you type and your tracker names to {provider} to match values.', 'quick.allow': 'Allow and continue', 'quick.aiProvider': 'the AI provider', 'quick.budget': 'Daily AI limit reached. Log in Check-in below.', 'quick.rateLimited': 'Too many quick logs. Try again shortly, or log in Check-in below.', 'quick.disabled': 'Plain-language logging is switched off. Log in Check-in below.', 'quick.consentRequired': 'Turn on AI insights in Settings first, or log in Check-in below.', 'quick.unavailable': 'Quick log is unavailable right now. Log in Check-in below.', 'quick.nothingMatched': 'Nothing matched your trackers. Create one, or ask your AI to.', 'quick.skipped': 'Skipped: {items}', 'quick.logged': 'Logged {count} value{suffix}.', 'quick.loggedPartial': 'Logged {saved} of {total}. Try the rest in Check-in.', 'quick.remove': 'Remove {name}', 'quick.logIt': 'Log it', 'quick.logAll': 'Log all {count}', 'quick.cancel': 'Cancel', 'quick.yes': 'Yes', 'quick.no': 'No', 'quick.scale': '{value} / 10',
    },
    'pt-BR': {
        'medications.title': 'Medicamentos', 'medications.description': 'Acompanhe doses, níveis estimados, estoque e sintomas juntos.', 'medications.close': 'Fechar', 'medications.add': 'Adicionar medicamento', 'medications.loadError': 'Não foi possível carregar medicamentos. Tente novamente.', 'medications.saveError': 'Não foi possível salvar o medicamento. Confira os campos e tente novamente.', 'medications.doseError': 'Não foi possível registrar a dose. Tente novamente.', 'medications.name': 'Nome do medicamento', 'medications.genericName': 'Nome genérico', 'medications.halfLife': 'Meia-vida em horas', 'medications.doseUnit': 'Unidade da dose', 'medications.supplyQuantity': 'Quantidade em estoque', 'medications.supplyUnit': 'Unidade do estoque', 'medications.symptomTracker': 'Tracker de sintomas', 'medications.labTracker': 'Tracker de exames', 'medications.chooseLater': 'Escolher depois', 'medications.save': 'Salvar medicamento', 'medications.empty': 'Nenhum medicamento ainda. Adicione um para ver níveis e histórico.', 'medications.genericMissing': 'Nome genérico não informado', 'medications.halfLifeMissing': 'Adicione a meia-vida para estimar o nível restante.', 'medications.estimatedHalfLife': 'Meia-vida estimada: {hours} horas', 'medications.supplyMissing': 'Estoque não informado', 'medications.supplyValue': '{value} {unit} em estoque', 'medications.units': 'unidades', 'medications.symptomResponse': 'Resposta dos sintomas', 'medications.labs': 'Exames', 'medications.chooseTracker': 'escolha um tracker', 'medications.estimatedLevel': 'Nível estimado agora', 'medications.dosePlaceholder': 'Dose ({unit})', 'medications.logDose': 'Registrar dose', 'medications.recentDoses': 'Doses recentes', 'medications.noDoses': 'Nenhuma dose registrada.', 'medications.noLinkedData': 'Nenhum dado vinculado ainda', 'data.medicationContext': 'Contexto dos medicamentos', 'data.medicationDescription': 'Revise o histórico de doses e os níveis estimados junto dos seus dados.', 'data.medications': 'Medicamentos', 'data.timeline': 'Linha do tempo', 'data.compareLab': 'Comparar no Lab', 'data.addHalfLife': 'Adicione a meia-vida para estimar o nível', 'data.estimatedNow': '{value} {unit} estimado agora', 'timeline.title': 'Linha do tempo', 'timeline.description': 'Uma visão cronológica dos registros e das doses de medicamentos.', 'timeline.loading': 'Carregando linha do tempo…', 'timeline.empty': 'Nenhum registro ainda.', 'timeline.trackerEntry': 'Registro do tracker', 'calendar.activity': 'Atividade de check-in', 'calendar.chooseDate': 'Escolha qualquer data para abrir seus registros.', 'calendar.previous': 'Semana anterior', 'calendar.next': 'Próxima semana', 'calendar.records': '{count} registros', 'calendar.record': '{count} registro', 'calendar.addRecords': 'Adicionar registros', 'calendar.openDate': 'Abrir data', 'calendar.activeDays': 'Dias ativos', 'calendar.currentStreak': 'Sequência atual', 'calendar.bestStreak': 'Melhor sequência', 'quick.actions': 'Ações rápidas', 'quick.logAnotherDate': 'Registrar outra data', 'quick.createTracker': 'Criar tracker', 'quick.ownWords': 'Registre com suas palavras', 'quick.placeholder': 'Dormi 7h, tomei dois cafés, dor de cabeça 4 depois do almoço', 'quick.stopDictation': 'Parar ditado', 'quick.dictate': 'Ditar', 'quick.readLog': 'Ler meu registro', 'quick.consent': 'O registro rápido envia o que você digita e os nomes dos trackers para {provider} para associar valores.', 'quick.allow': 'Permitir e continuar', 'quick.aiProvider': 'o provedor de IA', 'quick.budget': 'O limite diário de IA foi atingido. Registre no Check-in abaixo.', 'quick.rateLimited': 'Muitos registros rápidos. Tente novamente em instantes ou registre no Check-in abaixo.', 'quick.disabled': 'O registro em linguagem natural está desativado. Registre no Check-in abaixo.', 'quick.consentRequired': 'Ative os insights de IA em Settings ou registre no Check-in abaixo.', 'quick.unavailable': 'O registro rápido está indisponível. Registre no Check-in abaixo.', 'quick.nothingMatched': 'Nada correspondeu aos seus trackers. Crie um ou peça à sua IA.', 'quick.skipped': 'Ignorados: {items}', 'quick.logged': 'Registrado {count} valor{suffix}.', 'quick.loggedPartial': 'Registrados {saved} de {total}. Tente o restante no Check-in.', 'quick.remove': 'Remover {name}', 'quick.logIt': 'Registrar', 'quick.logAll': 'Registrar todos: {count}', 'quick.cancel': 'Cancelar', 'quick.yes': 'Sim', 'quick.no': 'Não', 'quick.scale': '{value} / 10',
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

export function formatAppWeekday(value: Date) {
    return value.toLocaleDateString(detectLocale(), { weekday: 'long' });
}

export function formatAppMonthDay(value: Date) {
    return value.toLocaleDateString(detectLocale(), { month: 'short', day: 'numeric' });
}

export function formatAppMonthDayYear(value: Date) {
    return value.toLocaleDateString(detectLocale(), { month: 'short', day: 'numeric', year: 'numeric' });
}
