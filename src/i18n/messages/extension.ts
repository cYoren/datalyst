import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'extension.meta.title': 'Datalyst Browser Extension — Quick Symptom & Habit Log',
    'extension.meta.description':
      'Log symptoms, sleep, and habits in one sentence from any browser tab. Press Alt+Shift+D or right-click text on Chrome, Firefox, Edge, Brave, and Safari.',
    'extension.meta.keyword1': 'datalyst browser extension',
    'extension.meta.keyword2': 'symptom tracker chrome extension',
    'extension.meta.keyword3': 'habit tracker firefox add-on',
    'extension.meta.keyword4': 'quick health log extension',
    'extension.meta.keyword5': 'safari symptom tracker',
    'extension.og.title': 'Datalyst Browser Extension — Quick Symptom & Habit Log',
    'extension.og.description':
      'Log symptoms, sleep, and habits in one sentence from any tab with Alt+Shift+D. Works on Chrome, Firefox, and Safari.',
    'extension.back': '← Back to Datalyst',
    'extension.title': 'Datalyst Quick Log Browser Extension',
    'extension.ledeBefore':
      'Log symptoms, sleep, caffeine, and habits in one natural sentence from any tab. Press ',
    'extension.ledeAfter':
      ' or right-click selected text, review the parsed values, and save straight to your Datalyst account.',
    'extension.ctaKey': 'Get your connection key',
    'extension.ctaAccount': 'Create free account',
    'extension.feature1.title': 'One sentence, multiple trackers',
    'extension.feature1.body':
      'Type \u201cslept 7h, two coffees, headache 4, walked\u201d and Datalyst matches each part to your existing trackers—hours, counts, 0–10 scales, and yes/no habits.',
    'extension.feature2.title': 'Daily checklist & N=1 experiments',
    'extension.feature2.body':
      'See your daily check-in progress, log active Lab experiment assignments in one tap, toggle Today/Yesterday for morning sleep entries, and view personal correlation insights.',
    'extension.feature3.title': 'Right-click selection & offline queue',
    'extension.feature3.body':
      'Highlight a note anywhere on the web and click \u201cLog selection to Datalyst\u201d, or keep logging even when offline—queued entries sync as soon as you reconnect.',
    'extension.feature4.title': 'Private by design',
    'extension.feature4.body':
      'No ads, no analytics, and no page-reading permissions. Only your connection key and recent phrases stay in browser storage, and Disconnect wipes them completely.',
    'extension.setup.title': 'How to set it up',
    'extension.setup.step1Before': 'Sign in or create a free account at ',
    'extension.setup.step1After': '.',
    'extension.setup.step2Before': 'Open ',
    'extension.setup.step2Link': 'Settings → Connect your AI',
    'extension.setup.step2Middle': ', choose ',
    'extension.setup.step2Strong': 'Chrome',
    'extension.setup.step2After': ', and copy your key.',
    'extension.setup.step3Before':
      'Paste the key into the Datalyst extension popup, then press ',
    'extension.setup.step3After': ' anytime to log.',
    'extension.faq.title': 'Frequently asked questions',
    'extension.faq.q1': 'Can the Datalyst extension read the websites I visit?',
    'extension.faq.a1':
      'No. The extension only requests storage and contextMenus permissions, plus host access to datalyst.one. It never reads your browsing history or page contents unless you explicitly highlight text and choose "Log selection to Datalyst".',
    'extension.faq.q2': 'Which browsers are supported?',
    'extension.faq.a2':
      'Datalyst quick log works on Chrome, Brave, Arc, Edge, Firefox (desktop and Android), and Safari (macOS and iOS).',
    'extension.faq.q3': 'How do I connect my Datalyst account?',
    'extension.faq.a3':
      'Open Datalyst Settings, choose Connect your AI, pick Chrome, and paste your personal key into the extension. You can revoke the key anytime.',
    'extension.jsonld.name': 'Datalyst: Quick Symptom & Habit Log',
    'extension.jsonld.description':
      'Browser extension to log symptoms, sleep, and habits in one sentence from any tab into Datalyst.',
  },
  'pt-BR': {
    'extension.meta.title': 'Extensão do Datalyst para Navegador — Registro Rápido de Sintomas e Hábitos',
    'extension.meta.description':
      'Registre sintomas, sono e hábitos em uma frase, de qualquer aba do navegador. Pressione Alt+Shift+D ou clique com o botão direito em um texto no Chrome, Firefox, Edge, Brave e Safari.',
    'extension.meta.keyword1': 'extensão do datalyst para navegador',
    'extension.meta.keyword2': 'rastreador de sintomas para chrome',
    'extension.meta.keyword3': 'complemento de rastreador de hábitos para firefox',
    'extension.meta.keyword4': 'extensão de registro rápido de saúde',
    'extension.meta.keyword5': 'rastreador de sintomas para safari',
    'extension.og.title': 'Extensão do Datalyst para Navegador — Registro Rápido de Sintomas e Hábitos',
    'extension.og.description':
      'Registre sintomas, sono e hábitos em uma frase, de qualquer aba, com Alt+Shift+D. Funciona no Chrome, Firefox e Safari.',
    'extension.back': '← Voltar para o Datalyst',
    'extension.title': 'Extensão de Registro Rápido do Datalyst para Navegador',
    'extension.ledeBefore':
      'Registre sintomas, sono, cafeína e hábitos em uma frase natural, de qualquer aba. Pressione ',
    'extension.ledeAfter':
      ' ou clique com o botão direito em um texto selecionado, revise os valores interpretados e salve direto na sua conta do Datalyst.',
    'extension.ctaKey': 'Obtenha sua chave de conexão',
    'extension.ctaAccount': 'Criar conta grátis',
    'extension.feature1.title': 'Uma frase, vários rastreadores',
    'extension.feature1.body':
      'Digite \u201cdormi 7h, dois cafés, dor de cabeça 4, caminhei\u201d e o Datalyst associa cada parte aos seus rastreadores existentes: horas, contagens, escalas de 0 a 10 e hábitos de sim/não.',
    'extension.feature2.title': 'Checklist diário e experimentos N=1',
    'extension.feature2.body':
      'Veja o progresso do seu check-in diário, registre as tarefas ativas de um experimento do Lab com um toque, alterne entre Hoje e Ontem nas entradas de sono da manhã e veja seus insights de correlação pessoais.',
    'extension.feature3.title': 'Seleção com botão direito e fila offline',
    'extension.feature3.body':
      'Destaque uma nota em qualquer lugar da web e clique em \u201cRegistrar seleção no Datalyst\u201d, ou continue registrando mesmo offline: as entradas na fila são sincronizadas assim que você se reconectar.',
    'extension.feature4.title': 'Privado por padrão',
    'extension.feature4.body':
      'Sem anúncios, sem análises e sem permissões para ler páginas. Apenas sua chave de conexão e frases recentes ficam no armazenamento do navegador, e Desconectar apaga tudo.',
    'extension.setup.title': 'Como configurar',
    'extension.setup.step1Before': 'Entre ou crie uma conta grátis em ',
    'extension.setup.step1After': '.',
    'extension.setup.step2Before': 'Abra ',
    'extension.setup.step2Link': 'Configurações → Conecte sua IA',
    'extension.setup.step2Middle': ', escolha ',
    'extension.setup.step2Strong': 'Chrome',
    'extension.setup.step2After': ' e copie sua chave.',
    'extension.setup.step3Before':
      'Cole a chave na janela da extensão do Datalyst e pressione ',
    'extension.setup.step3After': ' a qualquer momento para registrar.',
    'extension.faq.title': 'Perguntas frequentes',
    'extension.faq.q1': 'A extensão do Datalyst consegue ler os sites que eu visito?',
    'extension.faq.a1':
      'Não. A extensão solicita apenas as permissões storage e contextMenus, além de acesso ao host datalyst.one. Ela nunca lê seu histórico de navegação nem o conteúdo das páginas, a menos que você destaque um texto explicitamente e escolha "Registrar seleção no Datalyst".',
    'extension.faq.q2': 'Quais navegadores são compatíveis?',
    'extension.faq.a2':
      'O registro rápido do Datalyst funciona no Chrome, Brave, Arc, Edge, Firefox (desktop e Android) e Safari (macOS e iOS).',
    'extension.faq.q3': 'Como conecto minha conta do Datalyst?',
    'extension.faq.a3':
      'Abra as Configurações do Datalyst, escolha Conecte sua IA, selecione Chrome e cole sua chave pessoal na extensão. Você pode revogar a chave a qualquer momento.',
    'extension.jsonld.name': 'Datalyst: Registro Rápido de Sintomas e Hábitos',
    'extension.jsonld.description':
      'Extensão de navegador para registrar sintomas, sono e hábitos em uma frase, de qualquer aba, no Datalyst.',
  },
};

export default area;
