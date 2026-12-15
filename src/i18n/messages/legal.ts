import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'legal.common.privacyPolicy': 'Privacy Policy',
    'legal.common.cookieNotice': 'Cookie Notice',

    'legal.privacy.meta.title': 'Privacy Policy | Datalyst',
    'legal.privacy.meta.description':
      'How Datalyst handles the symptoms, habits, and account data you choose to log.',
    'legal.privacy.title': 'Privacy Policy',
    'legal.privacy.lastUpdated': 'Last updated: 2026-11-22',
    'legal.privacy.who.title': 'Who we are',
    'legal.privacy.who.body':
      'Datalyst is a symptom and habit tracker and a project by MedHub, based in Brazil. This policy applies to our websites, apps, and services.',
    'legal.privacy.who.contactLabel': 'Contact:',
    'legal.privacy.collect.title': 'Data we collect',
    'legal.privacy.collect.account': 'Account details: email, name, locale, timezone, theme.',
    'legal.privacy.collect.health':
      'Health data: the symptoms, mood, severity, sleep, medication and other tracker values you log, and any notes you attach to them.',
    'legal.privacy.collect.usage': 'Usage logs: session timestamps and events.',
    'legal.privacy.collect.consent': 'Consent records for health-related data.',
    'legal.privacy.health.title': 'Health data',
    'legal.privacy.health.body':
      'Datalyst is a tracker for health-related information. This section states what we access, what we do with it, and how you stay in control of it.',
    'legal.privacy.health.accessLabel': 'What we access.',
    'legal.privacy.health.accessBody':
      'The health information you type or tap into the app: symptoms, mood, severity, sleep, medication, cycle and other tracker values, with the notes attached to them. If you turn on an import from Apple Health or Health Connect, the app reads only the categories you select and writes back the entries you log. That permission is granted on your device and can be revoked in the system settings at any time.',
    'legal.privacy.health.useLabel': 'How we use it.',
    'legal.privacy.health.useBody':
      'To show your logs and history, to compute your trends, and to generate the insights you ask for. We do not use health data for advertising, we do not sell or rent it, and we do not use it to diagnose, treat, or make medical decisions about you.',
    'legal.privacy.health.processLabel': 'Who processes it.',
    'legal.privacy.health.processBody':
      'Your health data is tied to your account and is not visible to other users. Our service providers, such as hosting and database vendors, and the AI provider that converts a sentence into tracker values when you request an insight, process it only on our instructions.',
    'legal.privacy.health.controlLabel': 'Your control.',
    'legal.privacy.health.controlBody':
      'Health data is processed with your explicit consent, which you can withdraw in Settings. Withdrawing stops future collection, and you can export or delete your records at any time.',
    'legal.privacy.device.title': 'Information stored on your device',
    'legal.privacy.device.bodyBefore':
      'The app keeps cached service responses, pending offline check-ins, health-import settings, reminder settings and review-prompt history in your browser or device. Some of it can relate to your account and to the symptoms and habits you log. See our ',
    'legal.privacy.device.bodyAfter':
      ' for what each item holds, which account it belongs to and how the current app version clears it.',
    'legal.privacy.device.legacy':
      'Older unsynced check-ins may not record an account. They are never replayed under a different account and may remain in browser storage until site data is cleared.',
    'legal.privacy.use.title': 'How we use data',
    'legal.privacy.use.item1': 'Provide and personalize the service.',
    'legal.privacy.use.item2': 'Generate insights and analytics for your habits.',
    'legal.privacy.use.item3': 'Maintain security, prevent abuse, and ensure reliability.',
    'legal.privacy.bases.title': 'Legal bases',
    'legal.privacy.bases.body':
      'We process data based on contract performance (providing the service), legitimate interests (security and product improvements), and explicit consent where required, such as for health-related data.',
    'legal.privacy.sharing.title': 'Sharing and transfers',
    'legal.privacy.sharing.body':
      'We use service providers such as hosting, database, and authentication vendors. International transfers may occur; we rely on contractual safeguards where required.',
    'legal.privacy.analytics.title': 'Usage analytics',
    'legal.privacy.analytics.lead': 'Usage analytics.',
    'legal.privacy.analytics.body':
      'We use PostHog (PostHog, Inc., USA) to understand how Datalyst is used, for example which screens are opened and where people stop. PostHog receives anonymous usage events, never your name, your email or anything you type or log, and IP addresses are not stored. Data is transferred to the USA under the EU Standard Contractual Clauses. You can turn this off in Settings, under Privacy and consent.',
    'legal.privacy.analytics.selfHosted':
      'The self-hosted build sends no analytics at all, and neither does an installed phone app until a new app version ships with this in it.',
    'legal.privacy.extension.title': 'Browser extension',
    'legal.privacy.extension.body':
      'The Datalyst quick log extension for Chrome, Firefox and Safari keeps your connection key and up to four recent quick-log phrases in the browser\u2019s extension storage. When you press Read (or right-click selected text and send it to the popup), the sentence is sent to Datalyst, and our AI provider turns it into values for your trackers. When you press Log, only those values are saved to your account. The extension does not track your browsing, has no access to other sites unless you explicitly right-click selected text to log, and contains no ads or analytics. Disconnect removes the key and recent phrases from extension storage; you can also revoke the key in Settings.',
    'legal.privacy.retention.title': 'Retention',
    'legal.privacy.retention.body':
      'We keep personal data only as long as needed for the purposes described in this policy. You can request deletion at any time in account settings.',
    'legal.privacy.rights.title': 'Your rights',
    'legal.privacy.rights.body':
      'You can access, correct, export, or delete your data from the Settings page. If you need help, contact us at the email above. These rights apply under LGPD and, where applicable, GDPR.',

    'legal.terms.meta.title': 'Terms of Service | Datalyst',
    'legal.terms.meta.description':
      'The terms for using Datalyst, a symptom and habit tracker, and how the service and these terms apply to you.',
    'legal.terms.title': 'Terms of Service',
    'legal.terms.effective': 'Effective date: 2026-01-23',
    'legal.terms.provider.title': 'Provider',
    'legal.terms.provider.body':
      'Datalyst is a project by MedHub, based in Brazil. Contact us at contato@medicinahub.com.br.',
    'legal.terms.use.title': 'Use of the service',
    'legal.terms.use.body':
      'Datalyst provides tools for symptom and habit tracking, and for personal experiments. You are responsible for the accuracy of the data you submit and for keeping your account credentials secure.',
    'legal.terms.disclaimer.title': 'Health and wellness disclaimer',
    'legal.terms.disclaimer.body':
      'Datalyst is not a medical device and does not provide medical advice. Consult a qualified professional for medical guidance. Any insights provided are informational only.',
    'legal.terms.availability.title': 'Availability',
    'legal.terms.availability.body':
      'We may update, suspend, or discontinue features at any time. We will try to provide notice for material changes that affect your use of the service.',
    'legal.terms.termination.title': 'Account termination',
    'legal.terms.termination.body':
      'You can delete your account at any time from Settings. We may suspend accounts that violate these terms or applicable laws.',

    'legal.cookies.meta.title': 'Cookie Notice | Datalyst',
    'legal.cookies.meta.description':
      'How Datalyst uses essential cookies and local browser storage to keep you signed in.',
    'legal.cookies.title': 'Cookie Notice',
    'legal.cookies.lastUpdated': 'Last updated: 2026-11-22',
    'legal.cookies.cookies.title': 'Cookies',
    'legal.cookies.cookies.body':
      'When you sign in, authentication and security cookies are used to maintain your session and protect the service. They are needed for the signed-in features to work.',
    'legal.cookies.storage.title': 'Other browser storage',
    'legal.cookies.storage.body':
      'Datalyst also uses local storage and session storage. These are browser storage, not cookies. They support app features and can contain information linked to your account.',
    'legal.cookies.storage.item1Before': 'The ',
    'legal.cookies.storage.item1After':
      ' local-storage item keeps up to 512 KB of cached app API responses on this device. Responses can include the symptoms, habits, check-ins, notes and insights you entered. It records which account it belongs to and is only read back for that account; it is cleared when you sign out or delete your account, and may also be cleared by your browser.',
    'legal.cookies.storage.item2':
      'Pending offline check-ins are kept in one local-storage item until they sync. Each row records the account that wrote it and is replayed only under that account; a permanent rejection or account deletion removes it. A row can include the tracker, variable, value, date and note you entered.',
    'legal.cookies.storage.item3':
      'Health-import settings, such as the selected metrics and the last sync time, are saved locally per account. Health readings are not stored in this settings item.',
    'legal.cookies.storage.item4':
      'Reminder settings, the review-prompt history and the cookie-notice acknowledgement are saved on this device. A calendar swipe hint is kept for the current browser session only.',
    'legal.cookies.storage.item5Before':
      'The anonymous usage switch is kept on this device for the usage analytics described in the ',
    'legal.cookies.storage.item5After':
      '. It is default on and can be turned off in Settings, under Privacy and consent. In a browser, the random id that groups the events exists only for the visit and is not kept after it; the phone apps keep one random id per install. That id is not linked to your account, and PostHog stores nothing in cookies or browser storage.',
    'legal.cookies.legacy':
      'Check-ins saved by older versions may not record an account. Datalyst never replays those under a different account, and they may remain in browser storage until you clear site data in your browser settings.',
    'legal.cookies.managing.title': 'Managing cookies',
    'legal.cookies.managing.body':
      'You can control cookies and clear site storage in your browser settings. Blocking session cookies or local storage may prevent sign-in or app features from working. Deleting an account removes the local data this version of the app keeps for it on this device.',
    'legal.cookies.managing.seePrivacyBefore': 'For more details, see our ',
    'legal.cookies.managing.seePrivacyAfter': '.',
    'legal.cookies.managing.contactBefore': 'Contact us at ',
    'legal.cookies.managing.contactAfter': ' with questions about cookies.',

    'legal.contact.meta.title': 'Contact | Datalyst',
    'legal.contact.meta.description':
      'Contact Datalyst about your account, privacy, or the symptom and habit tracker.',
    'legal.contact.title': 'Contact',
    'legal.contact.subtitle':
      'Reach us for privacy requests, support, or partnership inquiries.',
    'legal.contact.company.title': 'Company',
    'legal.contact.company.body': 'Datalyst is a project by MedHub, based in Brazil.',
    'legal.contact.privacy.title': 'Privacy and data requests',
    'legal.contact.privacy.bodyBefore': 'Email ',
    'legal.contact.privacy.bodyAfter':
      ' for access, correction, export, or deletion requests.',
    'legal.contact.support.title': 'General support',
    'legal.contact.support.bodyBefore': 'Email ',
    'legal.contact.support.bodyAfter': ' for product issues or feedback.',
  },
  'pt-BR': {
    'legal.common.privacyPolicy': 'Política de Privacidade',
    'legal.common.cookieNotice': 'Aviso de Cookies',

    'legal.privacy.meta.title': 'Política de Privacidade | Datalyst',
    'legal.privacy.meta.description':
      'Como o Datalyst trata os sintomas, os hábitos e os dados de conta que você escolhe registrar.',
    'legal.privacy.title': 'Política de Privacidade',
    'legal.privacy.lastUpdated': 'Última atualização: 2026-11-22',
    'legal.privacy.who.title': 'Quem somos',
    'legal.privacy.who.body':
      'O Datalyst é um rastreador de sintomas e hábitos e um projeto da MedHub, com sede no Brasil. Esta política se aplica aos nossos sites, aplicativos e serviços.',
    'legal.privacy.who.contactLabel': 'Contato:',
    'legal.privacy.collect.title': 'Dados que coletamos',
    'legal.privacy.collect.account': 'Dados de conta: e-mail, nome, idioma, fuso horário, tema.',
    'legal.privacy.collect.health':
      'Dados de saúde: os sintomas, o humor, a intensidade, o sono, a medicação e outros valores de rastreador que você registra, além de quaisquer notas que você anexe a eles.',
    'legal.privacy.collect.usage': 'Registros de uso: horários de sessão e eventos.',
    'legal.privacy.collect.consent': 'Registros de consentimento para dados relacionados à saúde.',
    'legal.privacy.health.title': 'Dados de saúde',
    'legal.privacy.health.body':
      'O Datalyst é um rastreador de informações relacionadas à saúde. Esta seção explica o que acessamos, o que fazemos com esses dados e como você mantém o controle sobre eles.',
    'legal.privacy.health.accessLabel': 'O que acessamos.',
    'legal.privacy.health.accessBody':
      'As informações de saúde que você digita ou toca no aplicativo: sintomas, humor, intensidade, sono, medicação, ciclo e outros valores de rastreador, junto com as notas anexadas a eles. Se você ativar uma importação do Apple Health ou do Health Connect, o aplicativo lê apenas as categorias que você selecionar e grava de volta os registros que você fizer. Essa permissão é concedida no seu dispositivo e pode ser revogada nas configurações do sistema a qualquer momento.',
    'legal.privacy.health.useLabel': 'Como usamos.',
    'legal.privacy.health.useBody':
      'Para mostrar seus registros e seu histórico, calcular suas tendências e gerar os insights que você solicita. Não usamos dados de saúde para publicidade, não os vendemos nem alugamos e não os usamos para diagnosticar, tratar ou tomar decisões médicas sobre você.',
    'legal.privacy.health.processLabel': 'Quem processa.',
    'legal.privacy.health.processBody':
      'Seus dados de saúde estão vinculados à sua conta e não ficam visíveis para outros usuários. Nossos prestadores de serviço, como fornecedores de hospedagem e de banco de dados, e o provedor de IA que converte uma frase em valores de rastreador quando você solicita um insight processam esses dados apenas seguindo nossas instruções.',
    'legal.privacy.health.controlLabel': 'Seu controle.',
    'legal.privacy.health.controlBody':
      'Os dados de saúde são processados com o seu consentimento explícito, que você pode retirar em Configurações. A retirada interrompe a coleta futura, e você pode exportar ou excluir seus registros a qualquer momento.',
    'legal.privacy.device.title': 'Informações armazenadas no seu dispositivo',
    'legal.privacy.device.bodyBefore':
      'O aplicativo mantém respostas de serviço em cache, check-ins offline pendentes, configurações de importação de saúde, configurações de lembretes e o histórico de pedidos de avaliação no seu navegador ou dispositivo. Parte disso pode estar relacionada à sua conta e aos sintomas e hábitos que você registra. Consulte nosso ',
    'legal.privacy.device.bodyAfter':
      ' para saber o que cada item contém, a qual conta ele pertence e como a versão atual do aplicativo o remove.',
    'legal.privacy.device.legacy':
      'Check-ins antigos não sincronizados podem não registrar uma conta. Eles nunca são reenviados em uma conta diferente e podem permanecer no armazenamento do navegador até que os dados do site sejam limpos.',
    'legal.privacy.use.title': 'Como usamos os dados',
    'legal.privacy.use.item1': 'Fornecer e personalizar o serviço.',
    'legal.privacy.use.item2': 'Gerar insights e análises para seus hábitos.',
    'legal.privacy.use.item3': 'Manter a segurança, prevenir abusos e garantir a confiabilidade.',
    'legal.privacy.bases.title': 'Bases legais',
    'legal.privacy.bases.body':
      'Processamos dados com base na execução de contrato (fornecimento do serviço), em interesses legítimos (segurança e melhorias do produto) e no consentimento explícito quando exigido, como no caso de dados relacionados à saúde.',
    'legal.privacy.sharing.title': 'Compartilhamento e transferências',
    'legal.privacy.sharing.body':
      'Usamos prestadores de serviço como fornecedores de hospedagem, banco de dados e autenticação. Podem ocorrer transferências internacionais; quando exigido, recorremos a salvaguardas contratuais.',
    'legal.privacy.analytics.title': 'Análise de uso',
    'legal.privacy.analytics.lead': 'Análise de uso.',
    'legal.privacy.analytics.body':
      'Usamos o PostHog (PostHog, Inc., EUA) para entender como o Datalyst é usado, por exemplo quais telas são abertas e onde as pessoas param. O PostHog recebe eventos de uso anônimos, nunca seu nome, seu e-mail ou qualquer coisa que você digite ou registre, e endereços IP não são armazenados. Os dados são transferidos para os EUA sob as Cláusulas Contratuais Padrão da UE. Você pode desativar isso em Configurações, em Privacidade e consentimento.',
    'legal.privacy.analytics.selfHosted':
      'A versão auto-hospedada não envia nenhuma análise, e o aplicativo instalado no celular também não, até que uma nova versão do aplicativo seja lançada com esse recurso.',
    'legal.privacy.extension.title': 'Extensão de navegador',
    'legal.privacy.extension.body':
      'A extensão de registro rápido do Datalyst para Chrome, Firefox e Safari mantém sua chave de conexão e até quatro frases recentes de registro rápido no armazenamento da extensão no navegador. Quando você pressiona Ler (ou clica com o botão direito em um texto selecionado e o envia para a janela da extensão), a frase é enviada ao Datalyst, e nosso provedor de IA a converte em valores para os seus rastreadores. Quando você pressiona Registrar, apenas esses valores são salvos na sua conta. A extensão não rastreia a sua navegação, não tem acesso a outros sites a menos que você clique explicitamente com o botão direito em um texto selecionado para registrar, e não contém anúncios nem análises. Desconectar remove a chave e as frases recentes do armazenamento da extensão; você também pode revogar a chave em Configurações.',
    'legal.privacy.retention.title': 'Retenção',
    'legal.privacy.retention.body':
      'Mantemos os dados pessoais apenas pelo tempo necessário para as finalidades descritas nesta política. Você pode solicitar a exclusão a qualquer momento nas configurações da conta.',
    'legal.privacy.rights.title': 'Seus direitos',
    'legal.privacy.rights.body':
      'Você pode acessar, corrigir, exportar ou excluir seus dados na página de Configurações. Se precisar de ajuda, fale com a gente pelo e-mail acima. Esses direitos se aplicam sob a LGPD e, quando aplicável, sob o GDPR.',

    'legal.terms.meta.title': 'Termos de Serviço | Datalyst',
    'legal.terms.meta.description':
      'Os termos para usar o Datalyst, um rastreador de sintomas e hábitos, e como o serviço e estes termos se aplicam a você.',
    'legal.terms.title': 'Termos de Serviço',
    'legal.terms.effective': 'Data de vigência: 2026-01-23',
    'legal.terms.provider.title': 'Fornecedor',
    'legal.terms.provider.body':
      'O Datalyst é um projeto da MedHub, com sede no Brasil. Fale com a gente em contato@medicinahub.com.br.',
    'legal.terms.use.title': 'Uso do serviço',
    'legal.terms.use.body':
      'O Datalyst oferece ferramentas para rastrear sintomas e hábitos e para experimentos pessoais. Você é responsável pela exatidão dos dados que envia e por manter as credenciais da sua conta seguras.',
    'legal.terms.disclaimer.title': 'Aviso de saúde e bem-estar',
    'legal.terms.disclaimer.body':
      'O Datalyst não é um dispositivo médico e não oferece orientação médica. Consulte um profissional qualificado para orientação médica. Quaisquer insights fornecidos têm caráter apenas informativo.',
    'legal.terms.availability.title': 'Disponibilidade',
    'legal.terms.availability.body':
      'Podemos atualizar, suspender ou descontinuar recursos a qualquer momento. Vamos tentar avisar sobre mudanças relevantes que afetem seu uso do serviço.',
    'legal.terms.termination.title': 'Encerramento de conta',
    'legal.terms.termination.body':
      'Você pode excluir sua conta a qualquer momento em Configurações. Podemos suspender contas que violem estes termos ou a legislação aplicável.',

    'legal.cookies.meta.title': 'Aviso de Cookies | Datalyst',
    'legal.cookies.meta.description':
      'Como o Datalyst usa cookies essenciais e o armazenamento local do navegador para manter você conectado.',
    'legal.cookies.title': 'Aviso de Cookies',
    'legal.cookies.lastUpdated': 'Última atualização: 2026-11-22',
    'legal.cookies.cookies.title': 'Cookies',
    'legal.cookies.cookies.body':
      'Quando você entra, cookies de autenticação e segurança são usados para manter sua sessão e proteger o serviço. Eles são necessários para que os recursos disponíveis após o login funcionem.',
    'legal.cookies.storage.title': 'Outros armazenamentos do navegador',
    'legal.cookies.storage.body':
      'O Datalyst também usa o armazenamento local e o armazenamento de sessão. Esses são armazenamentos do navegador, não cookies. Eles dão suporte a recursos do aplicativo e podem conter informações vinculadas à sua conta.',
    'legal.cookies.storage.item1Before': 'O item de armazenamento local ',
    'legal.cookies.storage.item1After':
      ' mantém até 512 KB de respostas da API do aplicativo em cache neste dispositivo. As respostas podem incluir os sintomas, hábitos, check-ins, notas e insights que você inseriu. Ele registra a qual conta pertence e só é lido de volta para essa conta; é limpo quando você sai ou exclui sua conta e também pode ser limpo pelo seu navegador.',
    'legal.cookies.storage.item2':
      'Os check-ins offline pendentes ficam em um item de armazenamento local até serem sincronizados. Cada linha registra a conta que a escreveu e só é reenviada nessa conta; uma rejeição permanente ou a exclusão da conta a remove. Uma linha pode incluir o rastreador, a variável, o valor, a data e a nota que você inseriu.',
    'legal.cookies.storage.item3':
      'Configurações de importação de saúde, como as métricas selecionadas e o horário da última sincronização, são salvas localmente por conta. As leituras de saúde não são armazenadas nesse item de configurações.',
    'legal.cookies.storage.item4':
      'Configurações de lembretes, o histórico de pedidos de avaliação e o reconhecimento do aviso de cookies são salvos neste dispositivo. Uma dica de deslizar no calendário é mantida apenas para a sessão atual do navegador.',
    'legal.cookies.storage.item5Before':
      'A opção de uso anônimo é mantida neste dispositivo para a análise de uso descrita na ',
    'legal.cookies.storage.item5After':
      '. Ela vem ativada por padrão e pode ser desativada em Configurações, em Privacidade e consentimento. No navegador, o id aleatório que agrupa os eventos existe apenas durante a visita e não é mantido depois dela; os aplicativos para celular mantêm um id aleatório por instalação. Esse id não está vinculado à sua conta, e o PostHog não armazena nada em cookies ou no armazenamento do navegador.',
    'legal.cookies.legacy':
      'Check-ins salvos por versões antigas podem não registrar uma conta. O Datalyst nunca os reenvia em uma conta diferente, e eles podem permanecer no armazenamento do navegador até que você limpe os dados do site nas configurações do navegador.',
    'legal.cookies.managing.title': 'Gerenciar cookies',
    'legal.cookies.managing.body':
      'Você pode controlar cookies e limpar o armazenamento do site nas configurações do navegador. Bloquear cookies de sessão ou o armazenamento local pode impedir o login ou o funcionamento de recursos do aplicativo. Excluir uma conta remove os dados locais que esta versão do aplicativo mantém para ela neste dispositivo.',
    'legal.cookies.managing.seePrivacyBefore': 'Para mais detalhes, consulte nossa ',
    'legal.cookies.managing.seePrivacyAfter': '.',
    'legal.cookies.managing.contactBefore': 'Fale com a gente em ',
    'legal.cookies.managing.contactAfter': ' se tiver dúvidas sobre cookies.',

    'legal.contact.meta.title': 'Contato | Datalyst',
    'legal.contact.meta.description':
      'Fale com o Datalyst sobre sua conta, privacidade ou o rastreador de sintomas e hábitos.',
    'legal.contact.title': 'Contato',
    'legal.contact.subtitle':
      'Fale com a gente para pedidos de privacidade, suporte ou parcerias.',
    'legal.contact.company.title': 'Empresa',
    'legal.contact.company.body': 'O Datalyst é um projeto da MedHub, com sede no Brasil.',
    'legal.contact.privacy.title': 'Privacidade e pedidos de dados',
    'legal.contact.privacy.bodyBefore': 'Envie um e-mail para ',
    'legal.contact.privacy.bodyAfter':
      ' para solicitações de acesso, correção, exportação ou exclusão.',
    'legal.contact.support.title': 'Suporte geral',
    'legal.contact.support.bodyBefore': 'Envie um e-mail para ',
    'legal.contact.support.bodyAfter': ' para problemas ou comentários sobre o produto.',
  },
};

export default area;
