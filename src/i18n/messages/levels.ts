import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'levels.title': 'Levels',
    'levels.page.description':
      'Every dose you log fades at its own half-life. Pick the time you want it gone, and the curve tells you when to stop.',
    'levels.subtitle': 'What is still in you at bedtime.',
    'levels.empty.body':
      'Levels reads a number tracker that holds a dose, such as caffeine in mg, and shows how much of each one is left when you go to bed. Every entry counts as one dose at the time you logged it.',
    'levels.empty.createTracker': 'Create a tracker',
    'levels.empty.template': 'Start from a template',

    'levels.controls.tracker': 'Tracker',
    'levels.controls.trackerAria': 'Tracker to read doses from',
    'levels.controls.halfLife': 'Half-life',
    'levels.controls.halfLifeAria': 'Substance half-life',
    'levels.controls.bed': 'Bed',
    'levels.controls.bedAria': 'Bedtime',
    'levels.controls.floor': 'Floor',
    'levels.controls.floorAria': 'Level considered clear, in {unit}',

    'levels.summary.doses.one': '{count} dose',
    'levels.summary.doses.other': '{count} doses',
    'levels.summary.halfLife': 'half-life {hours} h',

    'levels.amount.label': 'Amount',
    'levels.log.saving': 'Logging…',
    'levels.log.button': 'Log {amount} {unit} at {time}',
    'levels.log.saved': 'Logged {amount} {unit} at {time}.',
    'levels.log.error': 'Could not save that dose. Try again, or log it in Check-in.',
    'levels.log.idle': 'One tap adds a dose at the time you press it.',

    'levels.plan.label': 'Or plan it',
    'levels.plan.timeAria': 'Time of the planned dose',
    'levels.plan.add': 'Add to plan',
    'levels.plan.item': '{amount} {unit} at {time}',
    'levels.plan.removeAria': 'Remove planned dose at {time}',
    'levels.plan.clear': 'Clear plan',

    'levels.sample.showing': 'Showing a sample day of three doses.',
    'levels.sample.back': 'Back to your data',
    'levels.sample.emptyBody':
      'No doses logged in this day yet. Log each one as its own entry and it lands here.',
    'levels.sample.show': 'Show a sample day',
    'levels.day.count.one': '{count} dose logged in this day.',
    'levels.day.count.other': '{count} doses logged in this day.',

    'levels.footnote':
      'One compartment, instant absorption, first-order elimination. Half-life varies between people ({preset} {range}), so read the shape, not the number.',

    'levels.curve.peak': 'PEAK {value} {unit}',
    'levels.curve.bed': 'BED {time}',
    'levels.curve.stillInYou': '{value} {unit} STILL IN YOU',
    'levels.curve.noDose': 'No cup today',
    'levels.curve.lastDose': 'Last cup by {time}',
    'levels.curve.stillOver': 'Still over the floor at dawn',
    'levels.curve.clears': 'Clears {time}',
    'levels.curve.aria':
      'Substance level through the day: peak {peak} {unit} at {peakTime}, {bedtime} {unit} at bedtime against a {floor} {unit} floor.',
    'levels.curve.ariaNoDose':
      'Substance level through the day: no dose logged, {bedtime} {unit} at bedtime against a {floor} {unit} floor.',
  },
  'pt-BR': {
    'levels.title': 'Níveis',
    'levels.page.description':
      'Cada dose que você registra decai na própria meia-vida. Escolha a hora em que quer que ela tenha sumido, e a curva mostra quando parar.',
    'levels.subtitle': 'O que ainda está no seu corpo na hora de dormir.',
    'levels.empty.body':
      'Níveis lê um rastreador numérico que guarda uma dose, como cafeína em mg, e mostra quanto de cada uma ainda resta na hora de dormir. Cada registro conta como uma dose no horário em que você registrou.',
    'levels.empty.createTracker': 'Criar um rastreador',
    'levels.empty.template': 'Começar com um modelo',

    'levels.controls.tracker': 'Rastreador',
    'levels.controls.trackerAria': 'Rastreador para ler as doses',
    'levels.controls.halfLife': 'Meia-vida',
    'levels.controls.halfLifeAria': 'Meia-vida da substância',
    'levels.controls.bed': 'Deitar',
    'levels.controls.bedAria': 'Hora de deitar',
    'levels.controls.floor': 'Piso',
    'levels.controls.floorAria': 'Nível considerado zerado, em {unit}',

    'levels.summary.doses.one': '{count} dose',
    'levels.summary.doses.other': '{count} doses',
    'levels.summary.halfLife': 'meia-vida {hours} h',

    'levels.amount.label': 'Quantidade',
    'levels.log.saving': 'Registrando…',
    'levels.log.button': 'Registrar {amount} {unit} às {time}',
    'levels.log.saved': 'Registrado {amount} {unit} às {time}.',
    'levels.log.error': 'Não foi possível salvar essa dose. Tente de novo ou registre no Check-in.',
    'levels.log.idle': 'Um toque adiciona uma dose no horário em que você tocar.',

    'levels.plan.label': 'Ou planeje',
    'levels.plan.timeAria': 'Horário da dose planejada',
    'levels.plan.add': 'Adicionar ao plano',
    'levels.plan.item': '{amount} {unit} às {time}',
    'levels.plan.removeAria': 'Remover a dose planejada para {time}',
    'levels.plan.clear': 'Limpar plano',

    'levels.sample.showing': 'Mostrando um dia de exemplo com três doses.',
    'levels.sample.back': 'Voltar aos seus dados',
    'levels.sample.emptyBody':
      'Nenhuma dose registrada neste dia ainda. Registre cada uma como um registro separado e ela aparece aqui.',
    'levels.sample.show': 'Mostrar um dia de exemplo',
    'levels.day.count.one': '{count} dose registrada neste dia.',
    'levels.day.count.other': '{count} doses registradas neste dia.',

    'levels.footnote':
      'Um compartimento, absorção instantânea, eliminação de primeira ordem. A meia-vida varia entre pessoas ({preset} {range}), então leia a forma, não o número.',

    'levels.curve.peak': 'PICO {value} {unit}',
    'levels.curve.bed': 'DEITAR {time}',
    'levels.curve.stillInYou': '{value} {unit} AINDA NO CORPO',
    'levels.curve.noDose': 'Nenhuma xícara hoje',
    'levels.curve.lastDose': 'Última xícara até {time}',
    'levels.curve.stillOver': 'Ainda acima do piso ao amanhecer',
    'levels.curve.clears': 'Zera {time}',
    'levels.curve.aria':
      'Nível da substância ao longo do dia: pico de {peak} {unit} às {peakTime}, {bedtime} {unit} na hora de dormir contra um piso de {floor} {unit}.',
    'levels.curve.ariaNoDose':
      'Nível da substância ao longo do dia: nenhuma dose registrada, {bedtime} {unit} na hora de dormir contra um piso de {floor} {unit}.',
  },
};

export default area;
