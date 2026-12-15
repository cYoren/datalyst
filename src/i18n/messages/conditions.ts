import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'conditions.meta.indexTitle': 'Condition trackers: migraine, POTS, IBS and more | Datalyst',
    'conditions.meta.indexDescription':
      'What to log for migraine, POTS, IBS and menopause, and what a month of your own data can show you before an appointment.',
    'conditions.meta.detailTitle': '{name} symptom tracker | Datalyst',
    'conditions.meta.schemaName': '{name} symptom tracker',
    'conditions.meta.keywordTracker': '{short} tracker',
    'conditions.meta.keywordDiary': '{short} diary app',
    'conditions.meta.keywordSymptomTracker': 'symptom tracker',
    'conditions.meta.keywordHabitTracker': 'habit tracker',

    'conditions.index.eyebrow': 'Conditions',
    'conditions.index.title': 'Track a condition you already have a name for',
    'conditions.index.lede':
      'Datalyst does not diagnose anything. It records how you feel and what you do, then compares the two, which is the part memory handles badly.',
    'conditions.index.notListedTitle': 'If your condition is not here',
    'conditions.index.notListedBody':
      'The log is the same for anything you can describe as a symptom and a habit. Create the fields that match your case and the comparison works the same way.',
    'conditions.index.start': 'Start a log',

    'conditions.detail.breadcrumb': 'Breadcrumb',
    'conditions.detail.title': '{name}: what to track and why',
    'conditions.detail.whatToLog': 'What to log',
    'conditions.detail.charts': 'What the charts can show',
    'conditions.detail.limits': 'What it cannot tell you',
    'conditions.detail.faq': 'Questions people ask',
    'conditions.detail.startTitle': 'Start with today',
    'conditions.detail.startBody':
      'One check-in takes under a minute. The first pattern usually shows up after two or three weeks of honest entries, and the record is the thing worth bringing to an appointment.',
    'conditions.detail.createAccount': 'Create a free account',
    'conditions.detail.otherConditions': 'Other conditions',
    'conditions.detail.updated': 'Updated {date}. Datalyst is a tracker, not a diagnostic tool.',

    'conditions.migraine.name': 'Migraine',
    'conditions.migraine.short': 'Migraine',
    'conditions.migraine.eyebrow': 'Headache diary',
    'conditions.migraine.summary':
      'Log headache days, sleep and the usual suspects, then see which ones line up with your attacks instead of guessing.',
    'conditions.migraine.intro.0':
      'A migraine diary is the standard thing clinicians ask for, and it is also the thing almost nobody keeps for more than a week. Paper gets lost, apps ask forty questions, and the record ends up with three entries from the worst day of the month.',
    'conditions.migraine.intro.1':
      'Datalyst keeps the log small: how you slept, what you drank and ate that you care about, how you felt, and whether there was a headache. The point is not a perfect record. The point is enough days in a row that a pattern can show up.',
    'conditions.migraine.log.0.label': 'Headache and severity',
    'conditions.migraine.log.0.detail':
      'A yes or no is not enough. Severity is what separates a bad afternoon from an attack that cost you the day.',
    'conditions.migraine.log.1.label': 'Sleep hours and quality',
    'conditions.migraine.log.1.detail':
      'Short and long sleep both show up in migraine reports. Log the number and how rested you felt.',
    'conditions.migraine.log.2.label': 'Caffeine and alcohol',
    'conditions.migraine.log.2.detail':
      'Both are common reported triggers, and both are easy to forget by the time the headache arrives.',
    'conditions.migraine.log.3.label': 'Meals and hydration',
    'conditions.migraine.log.3.detail':
      'Skipped meals and low fluid intake are reported often enough to be worth a field.',
    'conditions.migraine.log.4.label': 'Stress and screen time',
    'conditions.migraine.log.4.detail':
      'Two things people notice after the fact. Logging them daily turns "I think it was stress" into something countable.',
    'conditions.migraine.log.5.label': 'Acute medication',
    'conditions.migraine.log.5.detail':
      'What you took and when. Frequent use is itself a clinical question a clinician will ask about.',
    'conditions.migraine.patterns.0':
      'Which nights of short sleep come before a headache day, and which do not.',
    'conditions.migraine.patterns.1':
      'Whether headache days cluster after days with more caffeine than usual.',
    'conditions.migraine.patterns.2':
      'How often a stressful day is followed by an attack the next morning.',
    'conditions.migraine.patterns.3':
      'Whether your month has a shape at all, or the attacks are scattered.',
    'conditions.migraine.limits.0':
      'A correlation in your own log is a question for your clinician, not an answer.',
    'conditions.migraine.limits.1':
      'Removing a food or a habit based on a hunch can cost you something real, especially if the substitute is worse.',
    'conditions.migraine.limits.2':
      'This is not a diagnosis. Migraine has criteria, and so do the conditions that look like it.',
    'conditions.migraine.faq.0.q': 'Do I need to log every single day?',
    'conditions.migraine.faq.0.a':
      'The more complete the record, the more the comparison means. A check-in takes under a minute, and the days without a headache are as informative as the days with one.',
    'conditions.migraine.faq.1.q': 'Which triggers does the app look for?',
    'conditions.migraine.faq.1.a':
      'The ones you log. Datalyst compares your own fields against your own symptom days; it does not come with a fixed list of suspected triggers for everyone.',
    'conditions.migraine.faq.2.q': 'Can this replace a paper diary?',
    'conditions.migraine.faq.2.a':
      'It can if it is what you will actually keep. The format matters less than the number of consecutive days in the record.',

    'conditions.pots.name': 'POTS and orthostatic symptoms',
    'conditions.pots.short': 'POTS',
    'conditions.pots.eyebrow': 'Heart rate and symptoms',
    'conditions.pots.summary':
      'Track standing heart rate, fluid, salt and how you felt upright, so an appointment starts from data instead of a vague month.',
    'conditions.pots.intro.0':
      'Postural orthostatic tachycardia syndrome is diagnosed by a clinician, usually with orthostatic vitals or a tilt table test. What gets people to that appointment is often a month of vague memory: dizzy sometimes, worse in the morning, maybe after a hot shower.',
    'conditions.pots.intro.1':
      'A log that keeps resting and standing heart rate next to symptoms converts that memory into something a clinician can read in a minute. It does not make the diagnosis. It shortens the path to the conversation.',
    'conditions.pots.log.0.label': 'Resting heart rate',
    'conditions.pots.log.0.detail':
      'Taken lying or seated after a few minutes, so standing values have something to be compared against.',
    'conditions.pots.log.1.label': 'Standing heart rate',
    'conditions.pots.log.1.detail':
      'A reading after standing for a set time, plus how you felt at that moment.',
    'conditions.pots.log.2.label': 'Fluids and salt',
    'conditions.pots.log.2.detail':
      'The two things people with orthostatic symptoms are usually asked about, and the two most often estimated badly.',
    'conditions.pots.log.3.label': 'Dizziness, palpitations, presyncope',
    'conditions.pots.log.3.detail': 'Severity and timing matter more than the word used.',
    'conditions.pots.log.4.label': 'Activity and heat',
    'conditions.pots.log.4.detail':
      'Exercise, standing jobs, hot days and hot showers change the picture.',
    'conditions.pots.log.5.label': 'Sleep and meals',
    'conditions.pots.log.5.detail':
      'Morning symptoms and post-meal symptoms are a common pattern worth having documented.',
    'conditions.pots.patterns.0':
      'How often a standing heart rate rise lands on the same day as dizziness.',
    'conditions.pots.patterns.1':
      'Whether symptoms are worse on days with less fluid or fewer meals.',
    'conditions.pots.patterns.2': 'Whether the hard days cluster after exertion or heat.',
    'conditions.pots.patterns.3':
      'Which part of the day your symptoms actually happen, instead of "all the time".',
    'conditions.pots.limits.0':
      'Datalyst does not diagnose POTS or any other condition, and it does not read your vitals for you.',
    'conditions.pots.limits.1':
      'A wearable reading is not a clinical measurement. Bring the numbers to a clinician rather than acting on them alone.',
    'conditions.pots.limits.2':
      'Fainting, chest pain or a racing heart that does not settle needs medical attention, not a log.',
    'conditions.pots.faq.0.q': 'Where do the heart rate numbers come from?',
    'conditions.pots.faq.0.a':
      'From what you log, or from a wearable you already use. Datalyst compares the values you record; it does not measure your pulse itself.',
    'conditions.pots.faq.1.q': 'How long before a pattern is visible?',
    'conditions.pots.faq.1.a':
      'With one check-in a day, two to three weeks is usually enough to see whether symptom days share anything. Longer records are better for rare events.',
    'conditions.pots.faq.2.q': 'Is this useful if I already have a diagnosis?',
    'conditions.pots.faq.2.a':
      'That is the most common use: tracking how sleep, fluid, salt and activity relate to how you feel, and bringing a month of it to a follow-up.',

    'conditions.ibs.name': 'IBS and digestive symptoms',
    'conditions.ibs.short': 'IBS',
    'conditions.ibs.eyebrow': 'Food and symptom log',
    'conditions.ibs.summary':
      'Keep meals, stress and stool changes in one timeline so the next conversation about your gut starts from a record.',
    'conditions.ibs.intro.0':
      'Digestive symptoms are hard to reason about from memory because the lag is long. A meal can show up a day later, which is exactly the interval where recall stops being reliable.',
    'conditions.ibs.intro.1':
      'Datalyst puts meals, stress, sleep and symptoms on the same day grid, so a reaction that arrives 24 hours later still has a visible cause candidate. It is a record to think with, not a verdict about which food is guilty.',
    'conditions.ibs.log.0.label': 'Meals worth noting',
    'conditions.ibs.log.0.detail':
      'You do not need to log everything. Log the meals you suspect, plus a normal day here and there as a baseline.',
    'conditions.ibs.log.1.label': 'Abdominal pain and bloating',
    'conditions.ibs.log.1.detail':
      'Severity and time of day, so a late reaction is visible instead of being credited to the wrong meal.',
    'conditions.ibs.log.2.label': 'Stool frequency and form',
    'conditions.ibs.log.2.detail':
      'Bristol scale if you use it. Form changes are part of how clinicians classify the picture.',
    'conditions.ibs.log.3.label': 'Stress and sleep',
    'conditions.ibs.log.3.detail':
      'Both track closely with gut symptoms, and both are easy to under-report from memory.',
    'conditions.ibs.log.4.label': 'Fiber, caffeine, alcohol',
    'conditions.ibs.log.4.detail':
      'Common inputs people change by guesswork. Better to change one thing with a record behind it.',
    'conditions.ibs.patterns.0':
      'Whether pain days follow specific meals by a consistent interval.',
    'conditions.ibs.patterns.1':
      'How much of the variation tracks stress and sleep rather than food.',
    'conditions.ibs.patterns.2':
      'Whether symptoms cluster in a part of the day or after a specific meal size.',
    'conditions.ibs.patterns.3':
      'What changed in the weeks after you altered one thing, compared with the weeks before.',
    'conditions.ibs.limits.0':
      'Datalyst does not identify food intolerances, allergies or coeliac disease. Those need testing, not a log.',
    'conditions.ibs.limits.1':
      'Cutting foods out one by one without supervision can leave you with a narrower diet and the same symptoms.',
    'conditions.ibs.limits.2':
      'Red flags such as blood, weight loss, fever or waking at night with pain belong in a consultation, not a chart.',
    'conditions.ibs.faq.0.q': 'Do I have to log every meal?',
    'conditions.ibs.faq.0.a':
      'No. Log what you suspect and a sample of ordinary days. A record with gaps is still useful if the days you did log are honest.',
    'conditions.ibs.faq.1.q': 'Can the app tell me which food causes my symptoms?',
    'conditions.ibs.faq.1.a':
      'No. It shows which days line up. Turning that into a decision, especially a restrictive one, is a clinical and dietetic question.',
    'conditions.ibs.faq.2.q': 'Does it work with the low FODMAP approach?',
    'conditions.ibs.faq.2.a':
      'It can hold the record of the trial, including the reintroduction phase, which is the part most people lose track of.',

    'conditions.menopause.name': 'Menopause and perimenopause',
    'conditions.menopause.short': 'Menopause',
    'conditions.menopause.eyebrow': 'Symptom and cycle log',
    'conditions.menopause.summary':
      'Track hot flushes, sleep, mood and cycle changes across months, where memory is least reliable and variability is the rule.',
    'conditions.menopause.intro.0':
      'Perimenopause is defined by change over time, which makes it one of the worst things to assess from a single appointment and a good month. Symptoms come and go, cycles stretch and shorten, and sleep does its own thing.',
    'conditions.menopause.intro.1':
      'A log that runs for months shows the shape: whether flushes are getting more frequent, whether sleep got worse before or after the cycle changed, whether the week you feel worst has a pattern. That is the kind of record a clinician can use.',
    'conditions.menopause.log.0.label': 'Hot flushes and night sweats',
    'conditions.menopause.log.0.detail':
      'Count and severity, because frequency is what treatment decisions turn on.',
    'conditions.menopause.log.1.label': 'Sleep',
    'conditions.menopause.log.1.detail':
      'Hours and wakings. Night sweats and insomnia are separate problems that look the same in the morning.',
    'conditions.menopause.log.2.label': 'Mood and anxiety',
    'conditions.menopause.log.2.detail':
      'Daily rating, so a bad week can be compared with the weeks around it.',
    'conditions.menopause.log.3.label': 'Cycle timing and flow',
    'conditions.menopause.log.3.detail':
      'Even irregular cycles are data when the dates are written down.',
    'conditions.menopause.log.4.label': 'Treatment and supplements',
    'conditions.menopause.log.4.detail':
      'What you take, when you started, and what changed afterwards.',
    'conditions.menopause.log.5.label': 'Exercise, alcohol, caffeine',
    'conditions.menopause.log.5.detail':
      'Common modifiers of flushes and sleep that are hard to recall accurately.',
    'conditions.menopause.patterns.0':
      'Whether flushes are increasing, stable or fading over a period of months.',
    'conditions.menopause.patterns.1':
      'How sleep and mood moved when the cycle pattern changed.',
    'conditions.menopause.patterns.2':
      'What happened in the weeks after starting, stopping or changing a treatment.',
    'conditions.menopause.patterns.3': 'Which days of the month you actually feel worst.',
    'conditions.menopause.limits.0':
      'Datalyst does not diagnose perimenopause and does not recommend or adjust hormone therapy.',
    'conditions.menopause.limits.1':
      'A log cannot replace blood tests, and for perimenopause the tests are often less informative than the history.',
    'conditions.menopause.limits.2':
      'Bleeding between periods or after menopause needs a clinician, not an entry in an app.',
    'conditions.menopause.faq.0.q': 'How long should I track before it is useful?',
    'conditions.menopause.faq.0.a':
      'Two cycles, or about eight weeks, is usually enough to see the shape. Longer records make trends clearer, especially for sleep and mood.',
    'conditions.menopause.faq.1.q': 'Can I use it alongside hormone therapy?',
    'conditions.menopause.faq.1.a':
      'Yes. Logging the start date and dose changes is one of the more useful things the record can show at a follow-up.',
    'conditions.menopause.faq.2.q': 'Does it handle irregular cycles?',
    'conditions.menopause.faq.2.a':
      'It records the dates you log, irregular or not. The chart shows intervals, so stretching and shortening are visible rather than averaged away.',
  },
  'pt-BR': {
    'conditions.meta.indexTitle': 'Rastreadores de condições: enxaqueca, POTS, SII e mais | Datalyst',
    'conditions.meta.indexDescription':
      'O que registrar em enxaqueca, POTS, SII e menopausa, e o que um mês dos seus próprios dados pode mostrar antes de uma consulta.',
    'conditions.meta.detailTitle': '{name}: rastreador de sintomas | Datalyst',
    'conditions.meta.schemaName': '{name}: rastreador de sintomas',
    'conditions.meta.keywordTracker': 'rastreador de {short}',
    'conditions.meta.keywordDiary': 'app de diário de {short}',
    'conditions.meta.keywordSymptomTracker': 'rastreador de sintomas',
    'conditions.meta.keywordHabitTracker': 'rastreador de hábitos',

    'conditions.index.eyebrow': 'Condições',
    'conditions.index.title': 'Acompanhe uma condição que você já sabe o nome',
    'conditions.index.lede':
      'O Datalyst não diagnostica nada. Ele registra como você se sente e o que você faz, depois compara os dois, que é justamente a parte em que a memória falha.',
    'conditions.index.notListedTitle': 'Se a sua condição não estiver aqui',
    'conditions.index.notListedBody':
      'O registro é o mesmo para qualquer coisa que você consiga descrever como um sintoma e um hábito. Crie os campos que correspondem ao seu caso e a comparação funciona da mesma forma.',
    'conditions.index.start': 'Comece um registro',

    'conditions.detail.breadcrumb': 'Navegação estrutural',
    'conditions.detail.title': '{name}: o que registrar e por quê',
    'conditions.detail.whatToLog': 'O que registrar',
    'conditions.detail.charts': 'O que os gráficos podem mostrar',
    'conditions.detail.limits': 'O que ele não pode dizer',
    'conditions.detail.faq': 'Perguntas que as pessoas fazem',
    'conditions.detail.startTitle': 'Comece hoje',
    'conditions.detail.startBody':
      'Um check-in leva menos de um minuto. O primeiro padrão costuma aparecer depois de duas ou três semanas de registros honestos, e o histórico é o que vale levar para uma consulta.',
    'conditions.detail.createAccount': 'Criar uma conta grátis',
    'conditions.detail.otherConditions': 'Outras condições',
    'conditions.detail.updated': 'Atualizado em {date}. O Datalyst é um rastreador, não uma ferramenta de diagnóstico.',

    'conditions.migraine.name': 'Enxaqueca',
    'conditions.migraine.short': 'Enxaqueca',
    'conditions.migraine.eyebrow': 'Diário de dor de cabeça',
    'conditions.migraine.summary':
      'Registre os dias de dor de cabeça, o sono e os suspeitos de sempre, e veja quais deles acompanham as suas crises em vez de adivinhar.',
    'conditions.migraine.intro.0':
      'Um diário de enxaqueca é o que os profissionais de saúde costumam pedir, e também é o que quase ninguém mantém por mais de uma semana. O papel se perde, os aplicativos fazem quarenta perguntas, e o registro acaba com três entradas do pior dia do mês.',
    'conditions.migraine.intro.1':
      'O Datalyst mantém o registro pequeno: como você dormiu, o que bebeu e comeu que importa para você, como se sentiu e se houve dor de cabeça. O ponto não é um registro perfeito. O ponto é ter dias suficientes em sequência para que um padrão possa aparecer.',
    'conditions.migraine.log.0.label': 'Dor de cabeça e intensidade',
    'conditions.migraine.log.0.detail':
      'Um sim ou não não basta. A intensidade é o que separa uma tarde ruim de uma crise que custou o seu dia.',
    'conditions.migraine.log.1.label': 'Horas e qualidade do sono',
    'conditions.migraine.log.1.detail':
      'Sono curto e sono longo aparecem nos relatos de enxaqueca. Registre o número e como você se sentiu descansado.',
    'conditions.migraine.log.2.label': 'Cafeína e álcool',
    'conditions.migraine.log.2.detail':
      'Os dois são gatilhos relatados com frequência, e os dois são fáceis de esquecer quando a dor de cabeça chega.',
    'conditions.migraine.log.3.label': 'Refeições e hidratação',
    'conditions.migraine.log.3.detail':
      'Pular refeições e beber pouca água são relatados com frequência suficiente para valer um campo.',
    'conditions.migraine.log.4.label': 'Estresse e tempo de tela',
    'conditions.migraine.log.4.detail':
      'Duas coisas que as pessoas percebem depois do fato. Registrar diariamente transforma "acho que foi estresse" em algo contável.',
    'conditions.migraine.log.5.label': 'Medicação para crises',
    'conditions.migraine.log.5.detail':
      'O que você tomou e quando. O uso frequente é, por si só, uma questão clínica sobre a qual um profissional vai perguntar.',
    'conditions.migraine.patterns.0':
      'Quais noites de sono curto vêm antes de um dia de dor de cabeça, e quais não vêm.',
    'conditions.migraine.patterns.1':
      'Se os dias de dor de cabeça se agrupam depois de dias com mais cafeína que o normal.',
    'conditions.migraine.patterns.2':
      'Com que frequência um dia estressante é seguido por uma crise na manhã seguinte.',
    'conditions.migraine.patterns.3':
      'Se o seu mês tem alguma forma, ou se as crises estão espalhadas.',
    'conditions.migraine.limits.0':
      'Uma correlação no seu próprio registro é uma pergunta para o seu profissional de saúde, não uma resposta.',
    'conditions.migraine.limits.1':
      'Cortar um alimento ou um hábito com base em um palpite pode custar algo real, especialmente se o substituto for pior.',
    'conditions.migraine.limits.2':
      'Isto não é um diagnóstico. A enxaqueca tem critérios, e as condições que se parecem com ela também.',
    'conditions.migraine.faq.0.q': 'Preciso registrar todos os dias?',
    'conditions.migraine.faq.0.a':
      'Quanto mais completo o registro, mais a comparação significa. Um check-in leva menos de um minuto, e os dias sem dor de cabeça são tão informativos quanto os dias com dor.',
    'conditions.migraine.faq.1.q': 'Quais gatilhos o aplicativo procura?',
    'conditions.migraine.faq.1.a':
      'Os que você registra. O Datalyst compara os seus próprios campos com os seus próprios dias de sintoma; ele não vem com uma lista fixa de gatilhos suspeitos para todo mundo.',
    'conditions.migraine.faq.2.q': 'Isso pode substituir um diário de papel?',
    'conditions.migraine.faq.2.a':
      'Pode, se for o que você realmente vai manter. O formato importa menos do que o número de dias consecutivos no registro.',

    'conditions.pots.name': 'POTS e sintomas ortostáticos',
    'conditions.pots.short': 'POTS',
    'conditions.pots.eyebrow': 'Frequência cardíaca e sintomas',
    'conditions.pots.summary':
      'Acompanhe a frequência cardíaca em pé, líquidos, sal e como você se sentiu em pé, para que uma consulta comece com dados em vez de um mês vago.',
    'conditions.pots.intro.0':
      'A síndrome de taquicardia postural ortostática é diagnosticada por um profissional de saúde, geralmente com sinais vitais ortostáticos ou um teste de inclinação. O que leva as pessoas a essa consulta costuma ser um mês de memória vaga: tontura às vezes, pior pela manhã, talvez depois de um banho quente.',
    'conditions.pots.intro.1':
      'Um registro que mantém a frequência cardíaca de repouso e em pé ao lado dos sintomas transforma essa memória em algo que um profissional consegue ler em um minuto. Ele não faz o diagnóstico. Ele encurta o caminho até a conversa.',
    'conditions.pots.log.0.label': 'Frequência cardíaca de repouso',
    'conditions.pots.log.0.detail':
      'Medida deitado ou sentado após alguns minutos, para que os valores em pé tenham algo com que ser comparados.',
    'conditions.pots.log.1.label': 'Frequência cardíaca em pé',
    'conditions.pots.log.1.detail':
      'Uma leitura após ficar em pé por um tempo definido, mais como você se sentiu naquele momento.',
    'conditions.pots.log.2.label': 'Líquidos e sal',
    'conditions.pots.log.2.detail':
      'As duas coisas sobre as quais as pessoas com sintomas ortostáticos costumam ser questionadas, e as duas mais frequentemente estimadas errado.',
    'conditions.pots.log.3.label': 'Tontura, palpitações, pré-síncope',
    'conditions.pots.log.3.detail': 'A intensidade e o momento importam mais do que a palavra usada.',
    'conditions.pots.log.4.label': 'Atividade e calor',
    'conditions.pots.log.4.detail':
      'Exercício, trabalhos em pé, dias quentes e banhos quentes mudam o quadro.',
    'conditions.pots.log.5.label': 'Sono e refeições',
    'conditions.pots.log.5.detail':
      'Sintomas pela manhã e sintomas depois das refeições são um padrão comum que vale documentar.',
    'conditions.pots.patterns.0':
      'Com que frequência uma elevação da frequência cardíaca em pé cai no mesmo dia que a tontura.',
    'conditions.pots.patterns.1':
      'Se os sintomas são piores em dias com menos líquido ou menos refeições.',
    'conditions.pots.patterns.2':
      'Se os dias difíceis se agrupam depois de esforço ou calor.',
    'conditions.pots.patterns.3':
      'Em que parte do dia os seus sintomas realmente acontecem, em vez de "o tempo todo".',
    'conditions.pots.limits.0':
      'O Datalyst não diagnostica POTS nem qualquer outra condição, e não lê os seus sinais vitais por você.',
    'conditions.pots.limits.1':
      'Uma leitura de relógio ou pulseira não é uma medida clínica. Leve os números a um profissional em vez de agir apenas com base neles.',
    'conditions.pots.limits.2':
      'Desmaio, dor no peito ou coração acelerado que não se acalma exigem atenção médica, não um registro.',
    'conditions.pots.faq.0.q': 'De onde vêm os números de frequência cardíaca?',
    'conditions.pots.faq.0.a':
      'Do que você registra ou de um dispositivo que você já usa. O Datalyst compara os valores que você registra; ele não mede o seu pulso.',
    'conditions.pots.faq.1.q': 'Quanto tempo até um padrão ficar visível?',
    'conditions.pots.faq.1.a':
      'Com um check-in por dia, duas a três semanas costumam bastar para ver se os dias de sintoma têm algo em comum. Registros mais longos são melhores para eventos raros.',
    'conditions.pots.faq.2.q': 'Isso é útil se eu já tenho um diagnóstico?',
    'conditions.pots.faq.2.a':
      'É o uso mais comum: acompanhar como sono, líquido, sal e atividade se relacionam com como você se sente, e levar um mês disso para um retorno.',

    'conditions.ibs.name': 'SII e sintomas digestivos',
    'conditions.ibs.short': 'SII',
    'conditions.ibs.eyebrow': 'Registro de alimentos e sintomas',
    'conditions.ibs.summary':
      'Mantenha refeições, estresse e alterações intestinais em uma única linha do tempo, para que a próxima conversa sobre o seu intestino comece com um registro.',
    'conditions.ibs.intro.0':
      'Sintomas digestivos são difíceis de raciocinar a partir da memória porque o intervalo é longo. Uma refeição pode aparecer um dia depois, que é exatamente o intervalo em que a lembrança deixa de ser confiável.',
    'conditions.ibs.intro.1':
      'O Datalyst coloca refeições, estresse, sono e sintomas na mesma grade de dias, para que uma reação que chega 24 horas depois ainda tenha um candidato a causa visível. É um registro para pensar junto, não um veredito sobre qual alimento é o culpado.',
    'conditions.ibs.log.0.label': 'Refeições que valem anotar',
    'conditions.ibs.log.0.detail':
      'Você não precisa registrar tudo. Registre as refeições que você suspeita, mais um dia normal aqui e ali como linha de base.',
    'conditions.ibs.log.1.label': 'Dor abdominal e inchaço',
    'conditions.ibs.log.1.detail':
      'Intensidade e horário, para que uma reação tardia fique visível em vez de ser atribuída à refeição errada.',
    'conditions.ibs.log.2.label': 'Frequência e consistência das fezes',
    'conditions.ibs.log.2.detail':
      'Escala de Bristol, se você usa. Mudanças de consistência fazem parte de como os profissionais classificam o quadro.',
    'conditions.ibs.log.3.label': 'Estresse e sono',
    'conditions.ibs.log.3.detail':
      'Os dois acompanham de perto os sintomas intestinais, e os dois são fáceis de subestimar na memória.',
    'conditions.ibs.log.4.label': 'Fibras, cafeína, álcool',
    'conditions.ibs.log.4.detail':
      'Entradas comuns que as pessoas mudam por tentativa e erro. Melhor mudar uma coisa de cada vez com um registro por trás.',
    'conditions.ibs.patterns.0':
      'Se os dias de dor seguem refeições específicas em um intervalo consistente.',
    'conditions.ibs.patterns.1':
      'Quanto da variação acompanha estresse e sono em vez da comida.',
    'conditions.ibs.patterns.2':
      'Se os sintomas se agrupam em uma parte do dia ou depois de um tamanho específico de refeição.',
    'conditions.ibs.patterns.3':
      'O que mudou nas semanas depois de você alterar uma coisa, em comparação com as semanas anteriores.',
    'conditions.ibs.limits.0':
      'O Datalyst não identifica intolerâncias alimentares, alergias ou doença celíaca. Isso precisa de exames, não de um registro.',
    'conditions.ibs.limits.1':
      'Cortar alimentos um por um sem acompanhamento pode deixar você com uma dieta mais restrita e os mesmos sintomas.',
    'conditions.ibs.limits.2':
      'Sinais de alerta como sangue, perda de peso, febre ou acordar à noite com dor pertencem a uma consulta, não a um gráfico.',
    'conditions.ibs.faq.0.q': 'Preciso registrar todas as refeições?',
    'conditions.ibs.faq.0.a':
      'Não. Registre o que você suspeita e uma amostra de dias comuns. Um registro com lacunas ainda é útil se os dias registrados forem honestos.',
    'conditions.ibs.faq.1.q': 'O aplicativo consegue dizer qual alimento causa os meus sintomas?',
    'conditions.ibs.faq.1.a':
      'Não. Ele mostra quais dias se alinham. Transformar isso em uma decisão, especialmente uma restritiva, é uma questão clínica e nutricional.',
    'conditions.ibs.faq.2.q': 'Funciona com a abordagem low FODMAP?',
    'conditions.ibs.faq.2.a':
      'Pode guardar o registro do teste, incluindo a fase de reintrodução, que é a parte que a maioria das pessoas perde o fio.',

    'conditions.menopause.name': 'Menopausa e perimenopausa',
    'conditions.menopause.short': 'Menopausa',
    'conditions.menopause.eyebrow': 'Registro de sintomas e ciclo',
    'conditions.menopause.summary':
      'Acompanhe ondas de calor, sono, humor e mudanças do ciclo ao longo de meses, quando a memória é menos confiável e a variabilidade é a regra.',
    'conditions.menopause.intro.0':
      'A perimenopausa é definida pela mudança ao longo do tempo, o que a torna uma das piores coisas para avaliar em uma única consulta e um mês bom. Os sintomas vêm e vão, os ciclos se alongam e encurtam, e o sono faz o que quer.',
    'conditions.menopause.intro.1':
      'Um registro que dura meses mostra a forma: se as ondas de calor estão ficando mais frequentes, se o sono piorou antes ou depois de o ciclo mudar, se a semana em que você se sente pior tem um padrão. Esse é o tipo de registro que um profissional consegue usar.',
    'conditions.menopause.log.0.label': 'Ondas de calor e suores noturnos',
    'conditions.menopause.log.0.detail':
      'Quantidade e intensidade, porque a frequência é o que orienta decisões de tratamento.',
    'conditions.menopause.log.1.label': 'Sono',
    'conditions.menopause.log.1.detail':
      'Horas e despertares. Suores noturnos e insônia são problemas separados que parecem iguais pela manhã.',
    'conditions.menopause.log.2.label': 'Humor e ansiedade',
    'conditions.menopause.log.2.detail':
      'Avaliação diária, para que uma semana ruim possa ser comparada com as semanas ao redor.',
    'conditions.menopause.log.3.label': 'Momento e fluxo do ciclo',
    'conditions.menopause.log.3.detail':
      'Até ciclos irregulares são dados quando as datas são anotadas.',
    'conditions.menopause.log.4.label': 'Tratamento e suplementos',
    'conditions.menopause.log.4.detail':
      'O que você toma, quando começou e o que mudou depois.',
    'conditions.menopause.log.5.label': 'Exercício, álcool, cafeína',
    'conditions.menopause.log.5.detail':
      'Modificadores comuns das ondas de calor e do sono que são difíceis de lembrar com precisão.',
    'conditions.menopause.patterns.0':
      'Se as ondas de calor estão aumentando, estáveis ou diminuindo ao longo de meses.',
    'conditions.menopause.patterns.1':
      'Como o sono e o humor se moveram quando o padrão do ciclo mudou.',
    'conditions.menopause.patterns.2':
      'O que aconteceu nas semanas depois de começar, parar ou mudar um tratamento.',
    'conditions.menopause.patterns.3':
      'Em quais dias do mês você realmente se sente pior.',
    'conditions.menopause.limits.0':
      'O Datalyst não diagnostica a perimenopausa e não recomenda nem ajusta terapia hormonal.',
    'conditions.menopause.limits.1':
      'Um registro não substitui exames de sangue, e, na perimenopausa, os exames costumam ser menos informativos do que o histórico.',
    'conditions.menopause.limits.2':
      'Sangramento entre períodos ou depois da menopausa exige um profissional de saúde, não uma entrada em um aplicativo.',
    'conditions.menopause.faq.0.q': 'Por quanto tempo devo registrar antes de ficar útil?',
    'conditions.menopause.faq.0.a':
      'Dois ciclos, ou cerca de oito semanas, costumam bastar para ver a forma. Registros mais longos deixam as tendências mais claras, especialmente para sono e humor.',
    'conditions.menopause.faq.1.q': 'Posso usar junto com terapia hormonal?',
    'conditions.menopause.faq.1.a':
      'Sim. Registrar a data de início e as mudanças de dose é uma das coisas mais úteis que o registro pode mostrar em um retorno.',
    'conditions.menopause.faq.2.q': 'Ele lida com ciclos irregulares?',
    'conditions.menopause.faq.2.a':
      'Ele registra as datas que você anota, irregulares ou não. O gráfico mostra os intervalos, então alongamentos e encurtamentos ficam visíveis em vez de serem diluídos em uma média.',
  },
};

export default area;
