import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'cards.day1.title': 'Logged.',
    'cards.day1.detail': 'Tomorrow at the same time? A reminder makes the second day the easy one.',
    'cards.day3.title': 'Three days of {name}',
    'cards.day7.title': 'Your week of {name}',
    'cards.notLogged': 'not logged',
    'cards.bestDay': 'Best day: {day} ({value}).',
    'cards.hardestDay': 'Hardest day: {day} ({value}).',
    'cards.average.one': 'Average {value} across {count} logged day.',
    'cards.average.other': 'Average {value} across {count} logged days.',
    'cards.comparison':
      'On the {lowCount} days with {lowLabel}, {main} averaged {low}; on the {highCount} days with {highLabel}, it averaged {high} ({total} days logged, too few to call a pattern).',
    'cards.lowLabel': '{name} up to {value}',
    'cards.highLabel': '{name} over {value}',
    'cards.verdict.multiArm.headline': 'Not compared as two arms',
    'cards.verdict.multiArm.sentence':
      'This run had more than two conditions, so {outcome} is compared below as groups rather than as a change with a baseline.',
    'cards.verdict.unavailable.headline': 'No comparison to read yet',
    'cards.verdict.unavailable.sentence':
      'This run has no two-arm comparison: each arm needs at least three logged days with some variation in {outcome}.',
    'cards.verdict.notEnough.headline': 'Not enough data yet',
    'cards.verdict.notEnough.sentence':
      'Keep logging: {parts} needed before {outcome} can be compared.',
    'cards.verdict.notEnough.partA.one': '{count} more day of the first condition',
    'cards.verdict.notEnough.partA.other': '{count} more days of the first condition',
    'cards.verdict.notEnough.partB.one': '{count} more day of the second',
    'cards.verdict.notEnough.partB.other': '{count} more days of the second',
    'cards.verdict.notEnough.join': ' and ',
    'cards.verdict.noSpread.headline': 'No spread to compare',
    'cards.verdict.noSpread.sentence':
      'Every {change} looked the same, so this run cannot say how much of the change in {outcome} is real. Log a few varying days and look again.',
    'cards.verdict.clear.headline': 'A clear change',
    'cards.verdict.clear.sentence':
      'On the {change}, {outcome} differed by more than chance would explain. A randomized experiment on one person supports a conclusion about you on those days, not about anyone else.',
    'cards.verdict.withinNoise.headline': 'Within noise',
    'cards.verdict.withinNoise.sentence':
      'This experiment could not separate the {change} from your normal day-to-day variation in {outcome}. A null result about you is still a result.',
    'cards.number.noEffect':
      'No effect size to read: the two conditions did not both have enough logged days with variation.',
    'cards.number.noSpread':
      'Every day looked the same, so there is no spread to put an interval around.',
    'cards.number.interval': '{effect} (95% CI {low} to {high}, approximate)',
    'cards.days.count.one': '{count} day',
    'cards.days.count.other': '{count} days',
    'cards.days.loggedSuffix': ' · {count} logged',
    'cards.days.noDates': '{count} days logged',
    'cards.share.text': '{title}: {verdict}. {number}',
  },
  'pt-BR': {
    'cards.day1.title': 'Registrado.',
    'cards.day1.detail': 'Amanhã no mesmo horário? Um lembrete faz do segundo dia o dia fácil.',
    'cards.day3.title': 'Três dias de {name}',
    'cards.day7.title': 'Sua semana de {name}',
    'cards.notLogged': 'não registrado',
    'cards.bestDay': 'Melhor dia: {day} ({value}).',
    'cards.hardestDay': 'Dia mais difícil: {day} ({value}).',
    'cards.average.one': 'Média de {value} em {count} dia registrado.',
    'cards.average.other': 'Média de {value} em {count} dias registrados.',
    'cards.comparison':
      'Nos {lowCount} dias com {lowLabel}, {main} teve média de {low}; nos {highCount} dias com {highLabel}, a média foi {high} ({total} dias registrados, poucos demais para chamar de padrão).',
    'cards.lowLabel': '{name} até {value}',
    'cards.highLabel': '{name} acima de {value}',
    'cards.verdict.multiArm.headline': 'Não comparado como dois braços',
    'cards.verdict.multiArm.sentence':
      'Esta rodada tinha mais de duas condições, então {outcome} é comparado abaixo como grupos, não como uma mudança com linha de base.',
    'cards.verdict.unavailable.headline': 'Ainda não há comparação para ler',
    'cards.verdict.unavailable.sentence':
      'Esta rodada não tem comparação de dois braços: cada braço precisa de pelo menos três dias registrados com alguma variação em {outcome}.',
    'cards.verdict.notEnough.headline': 'Ainda não há dados suficientes',
    'cards.verdict.notEnough.sentence':
      'Continue registrando: faltam {parts} antes de comparar {outcome}.',
    'cards.verdict.notEnough.partA.one': '{count} dia a mais da primeira condição',
    'cards.verdict.notEnough.partA.other': '{count} dias a mais da primeira condição',
    'cards.verdict.notEnough.partB.one': '{count} dia a mais da segunda',
    'cards.verdict.notEnough.partB.other': '{count} dias a mais da segunda',
    'cards.verdict.notEnough.join': ' e ',
    'cards.verdict.noSpread.headline': 'Sem variação para comparar',
    'cards.verdict.noSpread.sentence':
      'Todos os registros de {change} pareceram iguais, então esta rodada não consegue dizer quanto da mudança em {outcome} é real. Registre alguns dias com variação e olhe de novo.',
    'cards.verdict.clear.headline': 'Uma mudança clara',
    'cards.verdict.clear.sentence':
      'Nos dias de {change}, {outcome} diferiu mais do que o acaso explicaria. Um experimento randomizado em uma pessoa sustenta uma conclusão sobre você nesses dias, não sobre outras pessoas.',
    'cards.verdict.withinNoise.headline': 'Dentro do ruído',
    'cards.verdict.withinNoise.sentence':
      'Este experimento não conseguiu separar {change} da sua variação normal do dia a dia em {outcome}. Um resultado nulo sobre você ainda é um resultado.',
    'cards.number.noEffect':
      'Sem tamanho de efeito para ler: as duas condições não tiveram dias registrados suficientes com variação.',
    'cards.number.noSpread':
      'Todos os dias pareceram iguais, então não há variação para colocar um intervalo em volta.',
    'cards.number.interval': '{effect} (IC 95% de {low} a {high}, aproximado)',
    'cards.days.count.one': '{count} dia',
    'cards.days.count.other': '{count} dias',
    'cards.days.loggedSuffix': ' · {count} registrados',
    'cards.days.noDates': '{count} dias registrados',
    'cards.share.text': '{title}: {verdict}. {number}',
  },
};

export default area;
