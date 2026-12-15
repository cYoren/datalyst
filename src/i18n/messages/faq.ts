import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'faq.q1': 'What is Datalyst?',
    'faq.a1':
      'A symptom, habit and medication tracker for web, iOS and Android. You log how you feel, what you do, the medications and supplements you take and your lab results, Datalyst shows which symptoms and habits move together, keeps medications and lab results beside them on one timeline, and helps you run a personal experiment.',
    'faq.q2': 'Is it free?',
    'faq.a2':
      'Yes. Everything Datalyst does today is free: unlimited trackers and check-ins, patterns, the Lab, the widgets, the full export of your data, and the self-hosted build. The source code is published under AGPL-3.0 if you would rather run it yourself.',
    'faq.q3': 'Does it diagnose anything?',
    'faq.a3':
      'No. Datalyst records and compares what you logged. A correlation of 0.62 with a p value of 0.004 over 42 days says the two things moved together in your record, not that one caused the other. That is a question for your clinician.',
    'faq.q4': 'How does the statistics work?',
    'faq.a4':
      'Any two variables logged on the same days are compared with a Pearson and a Spearman coefficient, with a p value and the number of days behind it. A pattern worth testing becomes a randomized N-of-1 experiment that alternates the change and the baseline in blocks.',
    'faq.q5': 'Can ChatGPT or Claude log data for me?',
    'faq.a5':
      'Yes, with a key you create in Settings. Datalyst runs a remote MCP server and a REST agent API, both scoped to your own data and revocable at any time.',
  },
  'pt-BR': {
    'faq.q1': 'O que é o Datalyst?',
    'faq.a1':
      'Um rastreador de sintomas, hábitos e medicamentos para web, iOS e Android. Você registra como se sente, o que faz, os medicamentos e suplementos que toma e os resultados dos seus exames, O Datalyst mostra quais sintomas e hábitos se movem juntos, deixa medicamentos e exames ao lado deles numa linha do tempo e ajuda você a rodar um experimento pessoal.',
    'faq.q2': 'É grátis?',
    'faq.a2':
      'Sim. Tudo o que o Datalyst faz hoje é grátis: rastreadores e check-ins ilimitados, padrões, o Lab, os widgets, a exportação completa dos seus dados e a versão auto-hospedada. O código-fonte é publicado sob AGPL-3.0 se você preferir rodar por conta própria.',
    'faq.q3': 'Isso diagnostica alguma coisa?',
    'faq.a3':
      'Não. O Datalyst registra e compara o que você registrou. Uma correlação de 0,62 com valor de p de 0,004 ao longo de 42 dias diz que as duas coisas se moveram juntas no seu registro, não que uma causou a outra. Essa é uma pergunta para seu profissional de saúde.',
    'faq.q4': 'Como as estatísticas funcionam?',
    'faq.a4':
      'Quaisquer duas variáveis registradas nos mesmos dias são comparadas com um coeficiente de Pearson e um de Spearman, com valor de p e o número de dias por trás. Um padrão que vale testar vira um experimento N de 1 randomizado que alterna a mudança e a linha de base em blocos.',
    'faq.q5': 'O ChatGPT ou o Claude podem registrar dados para mim?',
    'faq.a5':
      'Sim, com uma chave que você cria em Configurações. O Datalyst roda um servidor MCP remoto e uma API REST para agentes, ambos limitados aos seus próprios dados e revogáveis a qualquer momento.',
  },
};

export default area;
