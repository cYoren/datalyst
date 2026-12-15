import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'settings.title': 'Settings',
    'settings.subtitle': 'Manage your profile, privacy preferences, and account data.',
    'settings.signedOut': 'Please sign in to manage your account.',
    'settings.advanced.title': 'Advanced',

    'settings.profile.title': 'Profile',
    'settings.profile.description':
      'Update the information we use to personalize your experience.',
    'settings.profile.name': 'Name',
    'settings.profile.namePlaceholder': 'Your name',
    'settings.profile.email': 'Email (read-only)',
    'settings.profile.timezone': 'Timezone',
    'settings.profile.locale': 'Locale',
    'settings.profile.theme': 'Theme',
    'settings.profile.themeSystem': 'System',
    'settings.profile.themeLight': 'Light',
    'settings.profile.themeDark': 'Dark',
    'settings.profile.save': 'Save changes',
    'settings.profile.updated': 'Profile updated.',
    'settings.profile.saveError': 'Unable to save changes. Please try again.',

    'settings.privacy.title': 'Privacy and consent',
    'settings.privacy.description':
      'We only process health-related data with your explicit consent.',
    'settings.privacy.healthConsent':
      'I consent to the processing of health-related data (for example, sleep or mood logs).',
    'settings.privacy.save': 'Save privacy preferences',

    'settings.export.title': 'Export and import',
    'settings.export.description':
      'Download a JSON file with your profile, trackers, entries, medication records, and logs. Import one from another Datalyst to add its trackers, check-ins, and medication records here.',
    'settings.export.download': 'Download data export',
    'settings.export.importing': 'Importing…',
    'settings.export.importLabel': 'Import export file',
    'settings.export.imported': 'Imported {trackers} trackers, {entries} check-ins, and {medications} medication records.',
    'settings.export.error': 'Unable to export data. Please try again.',
    'settings.export.importError': 'Import failed. Please try again.',

    'settings.connectedApps.title': 'Connected apps',
    'settings.connectedApps.description':
      'Apps that write their own trackers here and read only the variables you ticked. Each one has its own key; disconnecting it revokes that key at once.',

    'settings.archive.title': 'Archive all trackers',
    'settings.archive.description':
      'Hides every tracker from Check-in. Logged data stays in your history and export.',
    'settings.archive.action': 'Archive all trackers',
    'settings.archive.confirm': 'Yes, archive all',
    'settings.archive.done': 'All trackers archived.',
    'settings.archive.partial': 'Some trackers could not be archived. Try again.',

    'settings.delete.title': 'Delete account',
    'settings.delete.description':
      'This permanently removes your data and cannot be undone.',
    'settings.delete.confirmLabel': 'Type DELETE to confirm',
    'settings.delete.typeConfirm': 'Type DELETE to confirm account deletion.',
    'settings.delete.verifyError':
      'Unable to verify your account. Refresh the page and try again.',
    'settings.delete.failed': 'Deletion failed',
    'settings.delete.error': 'Unable to delete account. Please contact support.',
    'settings.delete.action': 'Delete my account',

    'settings.aiConsent.body':
      'I consent to AI explanations reading my tracker names, types and units so it can describe a pattern in words. Your notes and the values you logged are not sent.',
    'settings.aiConsent.provider': 'Answers come from {provider}.',
    'settings.aiConsent.withdraw':
      'Turning this off deletes the answers already generated.',
    'settings.aiConsent.error': 'Could not save that preference.',

    'settings.analytics.body':
      'Share anonymous usage data. Which screens open and where people stop, so we can fix what loses people. It never includes your name, your email, your trackers, the values you log or your notes. Turning it off stops it on this device.',

    'settings.apiKeys.title': 'API keys and agents',
    'settings.apiKeys.description':
      'Let Claude, ChatGPT, Cursor or your own scripts read your trackers and log Check-ins through the Datalyst MCP server at',
    'settings.apiKeys.setupGuide': 'Setup guide',
    'settings.apiKeys.newKeyNotice':
      'Copy your new key now. For your security it will not be shown again.',
    'settings.apiKeys.copyKey': 'Copy key',
    'settings.apiKeys.nameLabel': 'Key name',
    'settings.apiKeys.namePlaceholder': 'For example, Claude Desktop',
    'settings.apiKeys.research':
      'Study research access. This key can read pseudonymous evidence from studies where you are an owner or analyst. Personal trackers are excluded.',
    'settings.apiKeys.writeResearch':
      'Allow creating study drafts. Recruitment and participant consent stay in the app.',
    'settings.apiKeys.write':
      'Allow writing (log Check-ins and create experiments). Without this the key is read only.',
    'settings.apiKeys.create': 'Create API key',
    'settings.apiKeys.loadError': 'Unable to load API keys.',
    'settings.apiKeys.createError': 'Unable to create key.',
    'settings.apiKeys.revokeTitle': 'Revoke API key',
    'settings.apiKeys.revokeAction': 'Revoke key',
    'settings.apiKeys.revokeConfirm':
      'Revoke "{name}"? Agents using it lose access right away.',
    'settings.apiKeys.revokedToast': 'Revoked "{name}".',
    'settings.apiKeys.revokeError': 'Unable to revoke key.',
    'settings.apiKeys.copyError': 'Copy failed. Select the key and copy it manually.',
    'settings.apiKeys.legacy': 'legacy',
    'settings.apiKeys.created': 'created',
    'settings.apiKeys.lastUsed': 'last used',
    'settings.apiKeys.never': 'Never',
    'settings.apiKeys.recentActivity': 'Recent activity for {name}',
    'settings.apiKeys.revoke': 'Revoke',
    'settings.apiKeys.event.read': 'read your data',
    'settings.apiKeys.event.write': 'logged a check-in',
    'settings.apiKeys.event.delete': 'removed a value',
    'settings.apiKeys.event.connect': 'connected',
    'settings.apiKeys.event.disconnect': 'disconnected',
    'settings.apiKeys.event.startTrial': 'started an experiment',
    'settings.apiKeys.event.completeExperiment': 'completed an experiment',
    'settings.apiKeys.event.createFromTemplate': 'created a tracker from a template',
    'settings.apiKeys.event.updateTracker': 'updated a tracker',
    'settings.apiKeys.event.archiveTracker': 'archived a tracker',
    'settings.apiKeys.event.saveTemplate': 'saved a template',
    'settings.apiKeys.event.updateEntry': 'updated an entry',
    'settings.apiKeys.event.archiveExperiment': 'archived an experiment',
    'settings.apiKeys.event.on': 'on {date}',
    'settings.apiKeys.scope.read': 'read',
    'settings.apiKeys.scope.write': 'write',
    'settings.apiKeys.scope.researchRead': 'research read',
    'settings.apiKeys.scope.researchWrite': 'research write',
    'settings.apiKeys.scope.widgetLog': 'check-in from the home screen',

    'settings.cloud.title': 'Take Datalyst with you',
    'settings.cloud.yours.one':
      'Your {count} tracker and every check-in live only on this server.',
    'settings.cloud.yours.other':
      'Your {count} trackers and every check-in live only on this server.',
    'settings.cloud.yoursFallback': 'Everything you log lives only on this server.',
    'settings.cloud.body':
      "Datalyst Cloud keeps the same app and adds what a home server can't.",
    'settings.cloud.feature.appsBold': 'iPhone and Android apps',
    'settings.cloud.feature.apps':
      'with home screen widgets and reminders. Log in three seconds.',
    'settings.cloud.feature.health':
      'Apple Health and Health Connect import: sleep, steps, heart rate, filled in for you.',
    'settings.cloud.feature.ai':
      'AI insights that explain your results, no API key needed.',
    'settings.cloud.feature.backupsBold': 'Automatic backups.',
    'settings.cloud.feature.backups':
      'A dead disk never takes your history with it.',
    'settings.cloud.move': 'Move my data to Cloud',
    'settings.cloud.notNow': 'Not now',
    'settings.cloud.footnote':
      'Downloads your export, then opens datalyst.one. Import it in Settings there. Your server keeps working either way.',

    'settings.connectAi.title': 'Log by talking to your AI',
    'settings.connectAi.description':
      'Tell Claude Code, Codex, Muse, Grok, Cursor or ChatGPT Desktop “slept 6 hours, headache 7 this afternoon” and it logs it here. It can also start new trackers, check today and read your results.',
    'settings.connectAi.assistantLabel': 'Assistant',
    'settings.connectAi.connect': 'Connect {name}',
    'settings.connectAi.keyNotice':
      'This key is shown only once and is never accepted in a URL. Revoke it any time under API keys below.',
    'settings.connectAi.localWarning':
      "Claude, ChatGPT, Muse and Grok on the web can't reach a server on your own network. Use Claude Code, Codex, Muse Code or Cursor here, or put your server behind a public address.",
    'settings.connectAi.createError': 'Could not create a key.',
    'settings.connectAi.copyError': 'Copy failed. Select the text and copy it.',
    'settings.connectAi.client.cursorAndOthers': 'Cursor and others',
    'settings.connectAi.step.claudeWeb':
      'Claude on the web asks for a connector URL and offers no field for a request header, so it cannot connect to Datalyst: the key is never accepted in a URL. Claude Code and other clients that let you set a header can. Point one at this URL:',
    'settings.connectAi.step.header': 'Then add this header:',
    'settings.connectAi.step.chatgptWeb':
      'ChatGPT on the web only takes a connector URL and has no field for a request header, so it cannot connect to Datalyst: the key is never accepted in a URL. ChatGPT Desktop and other clients that let you set a header can, and so can Claude Code below.',
    'settings.connectAi.step.headerUrl':
      'Where your client does have a header field, point it at this URL:',
    'settings.connectAi.step.terminal': 'Run this once in your terminal:',
    'settings.connectAi.step.mcpSettings':
      'Add this to your MCP settings (Cursor: ~/.cursor/mcp.json):',
    'settings.connectAi.step.muse':
      'Ask Muse in chat to create a custom connector for the Datalyst MCP server. Muse has no form for this; it asks for the key in a secure credentials prompt, never in chat. Copy this prompt:',
    'settings.connectAi.step.museHeader': 'When Muse asks for credentials, enter this in the secure prompt:',
    'settings.connectAi.step.museCode': 'Add this to your Muse Code settings (~/.config/muse/settings.json):',
    'settings.connectAi.step.codexEnv': 'First, put the key in an environment variable (add it to your shell profile):',
    'settings.connectAi.step.grokWeb':
      'In Grok, add a custom connector (Connectors, New Connector, Custom, Remote HTTPS). Paste this URL, then the header below. A key in the URL is never accepted.',
    'settings.connectAi.step.grokCli': 'Or use the Grok CLI in a terminal:',
    'settings.connectAi.step.chrome':
      'Install Datalyst for Chrome, open it from the toolbar and paste this key:',
    'settings.connectAi.step.watch':
      'Open Datalyst on your Apple Watch, tap Connect and enter this key:',

    'settings.connectedApps.action.read': 'read your values',
    'settings.connectedApps.action.write': 'wrote a value',
    'settings.connectedApps.action.delete': 'removed a value it wrote',
    'settings.connectedApps.action.connect': 'connected',
    'settings.connectedApps.action.disconnect': 'disconnected',
    'settings.connectedApps.disconnectConfirm':
      'Disconnect {name}? It stops reading and writing immediately. The trackers it wrote stay in your record.',
    'settings.connectedApps.disconnected': '{name} is disconnected.',
    'settings.connectedApps.disconnectError': 'Could not disconnect {name}. Try again.',
    'settings.connectedApps.connected': 'Connected',
    'settings.connectedApps.notConnected': 'Not connected',
    'settings.connectedApps.writes': 'Writes',
    'settings.connectedApps.mayRead': 'May read',
    'settings.connectedApps.nothingShared': 'Nothing — you shared no variables.',
    'settings.connectedApps.chooseWhenConnect': 'You choose when you connect.',
    'settings.connectedApps.lastSynced': 'Last synced {date}',
    'settings.connectedApps.connectedNothingSynced':
      'Connected, nothing synced yet',
    'settings.connectedApps.disconnect': 'Disconnect',
    'settings.connectedApps.connectHint':
      'Connect from the app: it opens Datalyst and asks what it may read.',
    'settings.connectedApps.footer':
      "An app key reaches only the app's own trackers and the variables you ticked. Disconnecting revokes it immediately; nothing it wrote is deleted unless you remove it.",
    'settings.connectedApps.app.advanced-dual-n-back.description':
      'Measures working memory. Reads the context you choose, writes your daily result.',
    'settings.connectedApps.app.advanced-dual-n-back.tracker':
      'Working memory (Advanced Dual N-Back)',
    'settings.connectedApps.app.advanced-dual-n-back.variable.dprime':
      'Sensitivity',
    'settings.connectedApps.app.advanced-dual-n-back.variable.level': 'Level',
    'settings.connectedApps.app.advanced-dual-n-back.variable.span': 'Span',

    'settings.data.title': 'Your data',
    'settings.data.keptUntilDeleted': 'kept until you delete it',
    'settings.data.deletedAfter': 'deleted after {days} days',
    'settings.data.bindingPrefix': 'The binding wording is in the',
    'settings.data.bindingMiddle': ', the ',
    'settings.data.bindingLast': ' and the ',

    'settings.reminders.title': 'Daily check-in reminder',
    'settings.reminders.at': 'Remind me at',
    'settings.reminders.denied':
      'Notifications are off for Datalyst. Turn them on in your phone settings.',
    'settings.reminders.skipped': 'Skipped on days you have already checked in.',

    'settings.health.title': 'Apple Health and Health Connect',
    'settings.health.unavailableBody':
      'Open Datalyst on your iPhone or Android phone to import sleep, steps, heart rate and more automatically. Your correlations start from day one, no manual logging needed.',
    'settings.health.cloudLink':
      'The phone apps run on Datalyst Cloud. Get them free',
    'settings.health.connectedTo': 'Connected to {name}',
    'settings.health.connectLabel': 'Connect {name}',
    'settings.health.lastSync':
      'Last sync: {date}. Syncs each time you open the app.',
    'settings.health.notYet': 'not yet',
    'settings.health.intro':
      'Import up to 90 days so your correlations start today. Read only: Datalyst never writes to your health data. Connecting allows Datalyst to process this health data.',
    'settings.health.metricsLegend': 'Metrics to import',
    'settings.health.saveMetrics': 'Save metrics',
    'settings.health.syncNow': 'Sync now',
    'settings.health.disconnect': 'Disconnect',
    'settings.health.confirmDisconnect':
      'Stop importing from {name} on this phone?',
    'settings.health.deleteData':
      'Also delete everything imported so far and disconnect other devices. Entries you logged yourself stay.',
    'settings.health.permissionHint':
      'To remove the permission itself, use {where}.',
    'settings.health.permissionApple': 'the Health app: Profile, Apps, Datalyst',
    'settings.health.permissionConnect': 'Health Connect settings',
    'settings.health.openSettings': 'Open Health Connect',
    'settings.health.msg.updating': 'Updating...',
    'settings.health.msg.importing':
      'Importing the last 90 days. This can take a moment.',
    'settings.health.msg.ok':
      'Up to date. Your health trackers are on the Data page.',
    'settings.health.msg.partial':
      'Imported what {name} allowed. Grant the rest in {name}, then tap Save metrics.',
    'settings.health.msg.history':
      'Imported the last 30 days. {name} on this phone does not allow older data.',
    'settings.health.msg.unavailable': '{name} is not available on this phone.',
    'settings.health.msg.denied':
      'Datalyst has no access yet. Allow it in {name}.',
    'settings.health.msg.failed':
      'Import did not finish. It will retry next time you open the app.',
    'settings.health.syncOk': 'Up to date.',
    'settings.health.syncError':
      'Sync did not finish. Check your connection and try again.',
    'settings.health.disconnectedDeleted':
      'Disconnected and imported data deleted.',
    'settings.health.disconnectedKept':
      'Disconnected. Imported data stays in your history.',
    'settings.health.deleteFailed':
      'Imported data could not be deleted, so you are still connected. Check your connection and try again.',

    'settings.language.title': 'Language',
    'settings.language.description':
      'Datalyst follows your country automatically. Choose a language to override it on this device.',

    'settings.server.title': 'Server',
    'settings.server.description': 'This app is connected to your self-hosted Datalyst server at {url}.',
    'settings.server.cloudDescription':
      'This app uses Datalyst Cloud, which is free. You can connect your own self-hosted server instead.',
    'settings.server.change': 'Change server',
    'settings.server.useOwn': 'Use my own server',
    'settings.server.useCloud': 'Use Datalyst Cloud',
    'settings.server.changing': 'Changing…',
    'settings.inventory.account.name': "Your account",
    'settings.inventory.account.what': "Email address, display name, language and time zone.",
    'settings.inventory.account.why': "To sign you in and to label your export.",
    'settings.inventory.account.where': "Settings → Profile, and Delete account",
    'settings.inventory.trackers.name': "Your trackers and check-ins",
    'settings.inventory.trackers.what': "The trackers you made, their questions, and every value, note and timestamp you logged.",
    'settings.inventory.trackers.why': "This is the product: patterns and experiments are computed from it.",
    'settings.inventory.trackers.where': "Data, and Download data export",
    'settings.inventory.medications.name': "Your medication records",
    'settings.inventory.medications.what': "The medicines, doses, routes and schedules you saved.",
    'settings.inventory.medications.why': "To keep your medication history in one place.",
    'settings.inventory.medications.where': "Medications, and Download data export",
    'settings.inventory.experiments.name': "Your experiments",
    'settings.inventory.experiments.what': "Which two trackers a test compares, its dates, and its verdict.",
    'settings.inventory.experiments.why': "To keep the result, and to say how sure it is.",
    'settings.inventory.experiments.where': "Lab → the experiment itself",
    'settings.inventory.aiConsent.name': "Whether you allowed AI explanations",
    'settings.inventory.aiConsent.what': "One yes or no for the whole account, and when you decided.",
    'settings.inventory.aiConsent.why': "To run an explanation only when you asked for one.",
    'settings.inventory.aiConsent.where': "Settings → Privacy and consent",
    'settings.inventory.aiAnswers.name': "AI answers already generated",
    'settings.inventory.aiAnswers.what': "The text of explanations you asked for, kept so the same question is not paid for twice.",
    'settings.inventory.aiAnswers.why': "To answer faster and cheaper, and to delete them the moment you withdraw consent.",
    'settings.inventory.aiAnswers.where': "Settings → Privacy and consent (withdrawing deletes them)",
    'settings.inventory.usageConsent.name': "Whether you share anonymous usage data",
    'settings.inventory.usageConsent.what': "One yes or no on this device, a random id for the visit in a browser (one per install in the phone apps), and neither is linked to your account.",
    'settings.inventory.usageConsent.why': "To count which screens are opened and where people stop, never what you logged.",
    'settings.inventory.usageConsent.where': "Settings → Privacy and consent (turning it off stops it)",
    'settings.inventory.connectedApps.name': "Connected-app keys and their activity",
    'settings.inventory.connectedApps.what': "Which app is connected, which variables it may read, and what its key did (action, tracker, day — never a value).",
    'settings.inventory.connectedApps.why': "So you can see what an app is doing and disconnect it in one tap.",
    'settings.inventory.connectedApps.where': "Settings → Connected apps",
    'settings.inventory.usageEvents.name': "Usage events",
    'settings.inventory.usageEvents.what': "A row per tracker or check-in created, changed or deleted: the kind of change, its id and when.",
    'settings.inventory.usageEvents.why': "To notice a broken release and to answer \"is anyone using this\" without reading a value.",
    'settings.inventory.usageEvents.where': "Deleted on a schedule; never includes what you logged",
    'settings.inventory.aiSpend.name': "Daily AI spending",
    'settings.inventory.aiSpend.what': "How many AI calls were made on a day and their rough cost, per account.",
    'settings.inventory.aiSpend.why': "To stop a runaway loop costing money, and to notice a bad release early.",
    'settings.inventory.aiSpend.where': "Deleted on a schedule; no content of any answer",
    'settings.inventory.keys.name': "Keys, and what each key did",
    'settings.inventory.keys.what': "An assistant or connected app, its key, what it may read, and one row per action: what, which tracker, which day.",
    'settings.inventory.keys.why': "So you can see what has access and revoke it in one tap.",
    'settings.inventory.keys.where': "Settings → Connected apps and Settings → API keys",
    'settings.inventory.healthImport.name': "Health import connections",
    'settings.inventory.healthImport.what': "Which device and health source you connected, the consent you gave, and when it last synced.",
    'settings.inventory.healthImport.why': "Health data may only be imported through a connection you made yourself.",
    'settings.inventory.healthImport.where': "Settings → Health import (disconnecting removes it)",
    'settings.inventory.studyConsent.name': "Study consent, if you joined a study",
    'settings.inventory.studyConsent.what': "A record that you agreed to a named study, when, and whether you withdrew.",
    'settings.inventory.studyConsent.why': "Research consent has to be auditable, and withdrawal has to be provable.",
    'settings.inventory.studyConsent.where': "The study page; contact us to withdraw",
    'settings.inventory.shares.name': "Timeline links you shared",
    'settings.inventory.shares.what': "Which part of your timeline each link shows, when it expires, and how many times it was opened.",
    'settings.inventory.shares.why': "So you can see what a professional can read and revoke a link in one tap.",
    'settings.inventory.shares.where': "The timeline; links stop working when you revoke them",
    'settings.inventoryPromise': "This is everything we hold about you. Export downloads all of it and Delete account removes it. AI explanations and health import run only while you have consented to them.",
  },
  'pt-BR': {
    'settings.title': 'Configurações',
    'settings.subtitle':
      'Gerencie seu perfil, suas preferências de privacidade e os dados da sua conta.',
    'settings.signedOut': 'Entre na sua conta para gerenciá-la.',
    'settings.advanced.title': 'Avançado',

    'settings.profile.title': 'Perfil',
    'settings.profile.description':
      'Atualize as informações que usamos para personalizar sua experiência.',
    'settings.profile.name': 'Nome',
    'settings.profile.namePlaceholder': 'Seu nome',
    'settings.profile.email': 'E-mail (somente leitura)',
    'settings.profile.timezone': 'Fuso horário',
    'settings.profile.locale': 'Localidade',
    'settings.profile.theme': 'Tema',
    'settings.profile.themeSystem': 'Sistema',
    'settings.profile.themeLight': 'Claro',
    'settings.profile.themeDark': 'Escuro',
    'settings.profile.save': 'Salvar alterações',
    'settings.profile.updated': 'Perfil atualizado.',
    'settings.profile.saveError':
      'Não foi possível salvar as alterações. Tente de novo.',

    'settings.privacy.title': 'Privacidade e consentimento',
    'settings.privacy.description':
      'Só processamos dados de saúde com o seu consentimento explícito.',
    'settings.privacy.healthConsent':
      'Consinto com o processamento de dados de saúde (por exemplo, registros de sono ou humor).',
    'settings.privacy.save': 'Salvar preferências de privacidade',

    'settings.export.title': 'Exportar e importar',
    'settings.export.description':
      'Baixe um arquivo JSON com seu perfil, rastreadores, registros de medicamentos e histórico. Importe um arquivo de outro Datalyst para adicionar rastreadores, check-ins e registros de medicamentos aqui.',
    'settings.export.download': 'Baixar exportação de dados',
    'settings.export.importing': 'Importando…',
    'settings.export.importLabel': 'Importar arquivo de exportação',
    'settings.export.imported':
      'Importados {trackers} rastreadores, {entries} check-ins e {medications} registros de medicamentos.',
    'settings.export.error': 'Não foi possível exportar os dados. Tente de novo.',
    'settings.export.importError': 'A importação falhou. Tente de novo.',

    'settings.connectedApps.title': 'Apps conectados',
    'settings.connectedApps.description':
      'Apps que gravam os próprios rastreadores aqui e leem apenas as variáveis que você marcou. Cada um tem a própria chave; desconectar revoga essa chave na hora.',

    'settings.archive.title': 'Arquivar todos os rastreadores',
    'settings.archive.description':
      'Oculta todos os rastreadores do Check-in. Os dados registrados continuam no seu histórico e na exportação.',
    'settings.archive.action': 'Arquivar todos os rastreadores',
    'settings.archive.confirm': 'Sim, arquivar todos',
    'settings.archive.done': 'Todos os rastreadores foram arquivados.',
    'settings.archive.partial':
      'Não foi possível arquivar alguns rastreadores. Tente de novo.',

    'settings.delete.title': 'Excluir conta',
    'settings.delete.description':
      'Isso remove seus dados permanentemente e não pode ser desfeito.',
    'settings.delete.confirmLabel': 'Digite DELETE para confirmar',
    'settings.delete.typeConfirm':
      'Digite DELETE para confirmar a exclusão da conta.',
    'settings.delete.verifyError':
      'Não foi possível verificar sua conta. Atualize a página e tente de novo.',
    'settings.delete.failed': 'Falha na exclusão',
    'settings.delete.error':
      'Não foi possível excluir a conta. Fale com o suporte.',
    'settings.delete.action': 'Excluir minha conta',

    'settings.aiConsent.body':
      'Consinto que as explicações de IA leiam os nomes, os tipos e as unidades dos meus rastreadores para descrever um padrão em palavras. Suas notas e os valores que você registrou não são enviados.',
    'settings.aiConsent.provider': 'As respostas vêm de {provider}.',
    'settings.aiConsent.withdraw':
      'Desativar isso exclui as respostas já geradas.',
    'settings.aiConsent.error': 'Não foi possível salvar essa preferência.',

    'settings.analytics.body':
      'Compartilhar dados de uso anônimos. Quais telas são abertas e onde as pessoas param, para corrigirmos o que faz as pessoas desistirem. Nunca inclui seu nome, seu e-mail, seus rastreadores, os valores que você registra ou suas notas. Desativar interrompe o envio neste dispositivo.',

    'settings.apiKeys.title': 'Chaves de API e agentes',
    'settings.apiKeys.description':
      'Permita que Claude, ChatGPT, Cursor ou seus próprios scripts leiam seus rastreadores e registrem check-ins pelo servidor MCP do Datalyst em',
    'settings.apiKeys.setupGuide': 'Guia de configuração',
    'settings.apiKeys.newKeyNotice':
      'Copie sua nova chave agora. Por segurança, ela não será mostrada de novo.',
    'settings.apiKeys.copyKey': 'Copiar chave',
    'settings.apiKeys.nameLabel': 'Nome da chave',
    'settings.apiKeys.namePlaceholder': 'Por exemplo, Claude Desktop',
    'settings.apiKeys.research':
      'Acesso de pesquisa em estudos. Esta chave pode ler evidências pseudonimizadas de estudos em que você é proprietário ou analista. Rastreadores pessoais ficam de fora.',
    'settings.apiKeys.writeResearch':
      'Permitir criar rascunhos de estudo. Recrutamento e consentimento dos participantes continuam no app.',
    'settings.apiKeys.write':
      'Permitir escrita (registrar check-ins e criar experimentos). Sem isso, a chave é somente leitura.',
    'settings.apiKeys.create': 'Criar chave de API',
    'settings.apiKeys.loadError':
      'Não foi possível carregar as chaves de API.',
    'settings.apiKeys.createError': 'Não foi possível criar a chave.',
    'settings.apiKeys.revokeTitle': 'Revogar chave de API',
    'settings.apiKeys.revokeAction': 'Revogar chave',
    'settings.apiKeys.revokeConfirm':
      'Revogar "{name}"? Os agentes que a usam perdem o acesso na hora.',
    'settings.apiKeys.revokedToast': 'Chave "{name}" revogada.',
    'settings.apiKeys.revokeError': 'Não foi possível revogar a chave.',
    'settings.apiKeys.copyError':
      'Não foi possível copiar. Selecione a chave e copie manualmente.',
    'settings.apiKeys.legacy': 'antiga',
    'settings.apiKeys.created': 'criada em',
    'settings.apiKeys.lastUsed': 'usada por último',
    'settings.apiKeys.never': 'Nunca',
    'settings.apiKeys.recentActivity': 'Atividade recente de {name}',
    'settings.apiKeys.revoke': 'Revogar',
    'settings.apiKeys.event.read': 'leu seus dados',
    'settings.apiKeys.event.write': 'registrou um check-in',
    'settings.apiKeys.event.delete': 'removeu um valor',
    'settings.apiKeys.event.connect': 'conectou',
    'settings.apiKeys.event.disconnect': 'desconectou',
    'settings.apiKeys.event.startTrial': 'iniciou um experimento',
    'settings.apiKeys.event.completeExperiment': 'concluiu um experimento',
    'settings.apiKeys.event.createFromTemplate': 'criou um rastreador a partir de um modelo',
    'settings.apiKeys.event.updateTracker': 'atualizou um rastreador',
    'settings.apiKeys.event.archiveTracker': 'arquivou um rastreador',
    'settings.apiKeys.event.saveTemplate': 'salvou um modelo',
    'settings.apiKeys.event.updateEntry': 'atualizou um registro',
    'settings.apiKeys.event.archiveExperiment': 'arquivou um experimento',
    'settings.apiKeys.event.on': 'em {date}',
    'settings.apiKeys.scope.read': 'leitura',
    'settings.apiKeys.scope.write': 'escrita',
    'settings.apiKeys.scope.researchRead': 'leitura de pesquisa',
    'settings.apiKeys.scope.researchWrite': 'escrita de pesquisa',
    'settings.apiKeys.scope.widgetLog': 'check-in pela tela inicial',

    'settings.cloud.title': 'Leve o Datalyst com você',
    'settings.cloud.yours.one':
      'Seu único rastreador e cada check-in ficam só neste servidor.',
    'settings.cloud.yours.other':
      'Seus {count} rastreadores e cada check-in ficam só neste servidor.',
    'settings.cloud.yoursFallback':
      'Tudo o que você registra fica só neste servidor.',
    'settings.cloud.body':
      'O Datalyst Cloud mantém o mesmo app e acrescenta o que um servidor em casa não consegue.',
    'settings.cloud.feature.appsBold': 'Apps para iPhone e Android',
    'settings.cloud.feature.apps':
      'com widgets na tela inicial e lembretes. Registre em três segundos.',
    'settings.cloud.feature.health':
      'Importação do Apple Health e do Health Connect: sono, passos, frequência cardíaca, preenchidos para você.',
    'settings.cloud.feature.ai':
      'Insights de IA que explicam seus resultados, sem precisar de chave de API.',
    'settings.cloud.feature.backupsBold': 'Backups automáticos.',
    'settings.cloud.feature.backups':
      'Um disco morto nunca leva seu histórico junto.',
    'settings.cloud.move': 'Mover meus dados para o Cloud',
    'settings.cloud.notNow': 'Agora não',
    'settings.cloud.footnote':
      'Baixa sua exportação e abre datalyst.one. Importe o arquivo nas Configurações de lá. Seu servidor continua funcionando de qualquer forma.',

    'settings.connectAi.title': 'Registre conversando com sua IA',
    'settings.connectAi.description':
      'Diga ao Claude Code, ao Codex, ao Muse, ao Grok, ao Cursor ou ao ChatGPT Desktop “dormi 6 horas, dor de cabeça 7 nesta tarde” e ele registra aqui. Também pode criar rastreadores, ver o dia de hoje e ler seus resultados.',
    'settings.connectAi.assistantLabel': 'Assistente',
    'settings.connectAi.connect': 'Conectar {name}',
    'settings.connectAi.keyNotice':
      'Esta chave é mostrada uma única vez e nunca é aceita em uma URL. Revogue quando quiser em Chaves de API, abaixo.',
    'settings.connectAi.localWarning':
      'Claude, ChatGPT, Muse e Grok na web não alcançam um servidor na sua própria rede. Use Claude Code, Codex, Muse Code ou Cursor aqui, ou coloque seu servidor atrás de um endereço público.',
    'settings.connectAi.createError': 'Não foi possível criar uma chave.',
    'settings.connectAi.copyError':
      'Não foi possível copiar. Selecione o texto e copie.',
    'settings.connectAi.client.cursorAndOthers': 'Cursor e outros',
    'settings.connectAi.step.claudeWeb':
      'O Claude na web pede uma URL de conector e não oferece campo para cabeçalho de requisição, então não consegue se conectar ao Datalyst: a chave nunca é aceita em uma URL. O Claude Code e outros clientes que permitem definir um cabeçalho conseguem. Aponte um deles para esta URL:',
    'settings.connectAi.step.header': 'Depois adicione este cabeçalho:',
    'settings.connectAi.step.chatgptWeb':
      'O ChatGPT na web só aceita uma URL de conector e não tem campo para cabeçalho de requisição, então não consegue se conectar ao Datalyst: a chave nunca é aceita em uma URL. O ChatGPT Desktop e outros clientes que permitem definir um cabeçalho conseguem, e o Claude Code abaixo também.',
    'settings.connectAi.step.headerUrl':
      'Se o seu cliente tiver um campo de cabeçalho, aponte-o para esta URL:',
    'settings.connectAi.step.terminal': 'Execute isto uma vez no seu terminal:',
    'settings.connectAi.step.mcpSettings':
      'Adicione isto às suas configurações de MCP (Cursor: ~/.cursor/mcp.json):',
    'settings.connectAi.step.muse':
      'Peça ao Muse no chat para criar um conector personalizado para o servidor MCP do Datalyst. O Muse não tem formulário para isso; ele pede a chave em um prompt seguro de credenciais, nunca no chat. Copie este prompt:',
    'settings.connectAi.step.museHeader': 'Quando o Muse pedir as credenciais, digite isto no prompt seguro:',
    'settings.connectAi.step.museCode': 'Adicione isto às configurações do Muse Code (~/.config/muse/settings.json):',
    'settings.connectAi.step.codexEnv': 'Primeiro, coloque a chave em uma variável de ambiente (adicione ao seu perfil de shell):',
    'settings.connectAi.step.grokWeb':
      'No Grok, adicione um conector personalizado (Conectores, Novo conector, Personalizado, HTTPS remoto). Cole esta URL e, depois, o cabeçalho abaixo. Uma chave na URL nunca é aceita.',
    'settings.connectAi.step.grokCli': 'Ou use o CLI do Grok no terminal:',
    'settings.connectAi.step.chrome':
      'Instale o Datalyst para Chrome, abra-o na barra de ferramentas e cole esta chave:',
    'settings.connectAi.step.watch':
      'Abra o Datalyst no seu Apple Watch, toque em Conectar e insira esta chave:',

    'settings.connectedApps.action.read': 'leu seus valores',
    'settings.connectedApps.action.write': 'gravou um valor',
    'settings.connectedApps.action.delete': 'removeu um valor que gravou',
    'settings.connectedApps.action.connect': 'conectou',
    'settings.connectedApps.action.disconnect': 'desconectou',
    'settings.connectedApps.disconnectConfirm':
      'Desconectar {name}? Ele para de ler e gravar imediatamente. Os rastreadores que ele gravou continuam no seu histórico.',
    'settings.connectedApps.disconnected': '{name} está desconectado.',
    'settings.connectedApps.disconnectError':
      'Não foi possível desconectar {name}. Tente de novo.',
    'settings.connectedApps.connected': 'Conectado',
    'settings.connectedApps.notConnected': 'Não conectado',
    'settings.connectedApps.writes': 'Grava',
    'settings.connectedApps.mayRead': 'Pode ler',
    'settings.connectedApps.nothingShared':
      'Nada — você não compartilhou nenhuma variável.',
    'settings.connectedApps.chooseWhenConnect':
      'Você escolhe na hora de conectar.',
    'settings.connectedApps.lastSynced': 'Última sincronização em {date}',
    'settings.connectedApps.connectedNothingSynced':
      'Conectado, nada sincronizado ainda',
    'settings.connectedApps.disconnect': 'Desconectar',
    'settings.connectedApps.connectHint':
      'Conecte pelo app: ele abre o Datalyst e pergunta o que pode ler.',
    'settings.connectedApps.footer':
      'A chave de um app alcança apenas os rastreadores do próprio app e as variáveis que você marcou. Desconectar revoga a chave na hora; nada do que ele gravou é excluído, a menos que você remova.',
    'settings.connectedApps.app.advanced-dual-n-back.description':
      'Mede a memória de trabalho. Lê o contexto que você escolher e grava seu resultado diário.',
    'settings.connectedApps.app.advanced-dual-n-back.tracker':
      'Memória de trabalho (Advanced Dual N-Back)',
    'settings.connectedApps.app.advanced-dual-n-back.variable.dprime':
      'Sensibilidade',
    'settings.connectedApps.app.advanced-dual-n-back.variable.level': 'Nível',
    'settings.connectedApps.app.advanced-dual-n-back.variable.span':
      'Extensão',

    'settings.data.title': 'Seus dados',
    'settings.data.keptUntilDeleted': 'mantido até você excluir',
    'settings.data.deletedAfter': 'excluído após {days} dias',
    'settings.data.bindingPrefix':
      'O texto que vale está nestes documentos:',
    'settings.data.bindingMiddle': ', ',
    'settings.data.bindingLast': ' e ',

    'settings.reminders.title': 'Lembrete diário de check-in',
    'settings.reminders.at': 'Me lembrar às',
    'settings.reminders.denied':
      'As notificações do Datalyst estão desativadas. Ative-as nas configurações do seu celular.',
    'settings.reminders.skipped':
      'Ignorado nos dias em que você já fez check-in.',

    'settings.health.title': 'Apple Health e Health Connect',
    'settings.health.unavailableBody':
      'Abra o Datalyst no seu iPhone ou Android para importar sono, passos, frequência cardíaca e mais automaticamente. Suas correlações começam no primeiro dia, sem registro manual.',
    'settings.health.cloudLink':
      'Os apps para celular rodam no Datalyst Cloud. Pegue grátis',
    'settings.health.connectedTo': 'Conectado ao {name}',
    'settings.health.connectLabel': 'Conectar {name}',
    'settings.health.lastSync':
      'Última sincronização: {date}. Sincroniza sempre que você abre o app.',
    'settings.health.notYet': 'ainda não',
    'settings.health.intro':
      'Importe até 90 dias para suas correlações começarem hoje. Somente leitura: o Datalyst nunca grava nos seus dados de saúde. Conectar permite que o Datalyst processe esses dados de saúde.',
    'settings.health.metricsLegend': 'Métricas para importar',
    'settings.health.saveMetrics': 'Salvar métricas',
    'settings.health.syncNow': 'Sincronizar agora',
    'settings.health.disconnect': 'Desconectar',
    'settings.health.confirmDisconnect':
      'Parar de importar do {name} neste celular?',
    'settings.health.deleteData':
      'Também excluir tudo o que foi importado até agora e desconectar outros dispositivos. Os registros que você mesmo fez continuam.',
    'settings.health.permissionHint':
      'Para remover a permissão em si, use {where}.',
    'settings.health.permissionApple':
      'o app Saúde: Perfil, Apps, Datalyst',
    'settings.health.permissionConnect': 'as configurações do Health Connect',
    'settings.health.openSettings': 'Abrir Health Connect',
    'settings.health.msg.updating': 'Atualizando...',
    'settings.health.msg.importing':
      'Importando os últimos 90 dias. Isso pode levar um momento.',
    'settings.health.msg.ok':
      'Tudo atualizado. Seus rastreadores de saúde estão na página Dados.',
    'settings.health.msg.partial':
      'Importamos o que o {name} permitiu. Libere o resto no {name} e toque em Salvar métricas.',
    'settings.health.msg.history':
      'Importados os últimos 30 dias. O {name} neste celular não permite dados mais antigos.',
    'settings.health.msg.unavailable':
      'O {name} não está disponível neste celular.',
    'settings.health.msg.denied':
      'O Datalyst ainda não tem acesso. Permita no {name}.',
    'settings.health.msg.failed':
      'A importação não terminou. Ela tenta de novo quando você abrir o app.',
    'settings.health.syncOk': 'Tudo atualizado.',
    'settings.health.syncError':
      'A sincronização não terminou. Verifique sua conexão e tente de novo.',
    'settings.health.disconnectedDeleted':
      'Desconectado e dados importados excluídos.',
    'settings.health.disconnectedKept':
      'Desconectado. Os dados importados continuam no seu histórico.',
    'settings.health.deleteFailed':
      'Não foi possível excluir os dados importados, então você continua conectado. Verifique sua conexão e tente de novo.',

    'settings.language.title': 'Idioma',
    'settings.language.description':
      'O Datalyst segue o seu país automaticamente. Escolha um idioma para substituir essa escolha neste dispositivo.',

    'settings.server.title': 'Servidor',
    'settings.server.description': 'Este aplicativo está conectado ao seu servidor Datalyst em {url}.',
    'settings.server.cloudDescription':
      'Este aplicativo usa o Datalyst Cloud, que é grátis. Você pode conectar o seu próprio servidor no lugar.',
    'settings.server.change': 'Trocar servidor',
    'settings.server.useOwn': 'Usar meu próprio servidor',
    'settings.server.useCloud': 'Usar o Datalyst Cloud',
    'settings.server.changing': 'Trocando…',
    'settings.inventory.account.name': "Sua conta",
    'settings.inventory.account.what': "Endereço de e-mail, nome de exibição, idioma e fuso horário.",
    'settings.inventory.account.why': "Para entrar na sua conta e identificar sua exportação.",
    'settings.inventory.account.where': "Configurações → Perfil, e Excluir conta",
    'settings.inventory.trackers.name': "Seus rastreadores e check-ins",
    'settings.inventory.trackers.what': "Os rastreadores que você criou, as perguntas deles e cada valor, nota e horário que você registrou.",
    'settings.inventory.trackers.why': "É o produto: padrões e experimentos são calculados a partir disso.",
    'settings.inventory.trackers.where': "Dados, e Baixar exportação de dados",
    'settings.inventory.medications.name': "Seus registros de medicamentos",
    'settings.inventory.medications.what': "Os medicamentos, doses, vias e horários que você salvou.",
    'settings.inventory.medications.why': "Para manter seu histórico de medicamentos em um só lugar.",
    'settings.inventory.medications.where': "Medicamentos e Baixar exportação de dados",
    'settings.inventory.experiments.name': "Seus experimentos",
    'settings.inventory.experiments.what': "Quais dois rastreadores um teste compara, as datas e o veredito.",
    'settings.inventory.experiments.why': "Para guardar o resultado e dizer o quão seguro ele é.",
    'settings.inventory.experiments.where': "Lab → o próprio experimento",
    'settings.inventory.aiConsent.name': "Se você permitiu explicações por IA",
    'settings.inventory.aiConsent.what': "Um sim ou não para a conta inteira, e quando você decidiu.",
    'settings.inventory.aiConsent.why': "Para gerar uma explicação só quando você pedir.",
    'settings.inventory.aiConsent.where': "Configurações → Privacidade e consentimento",
    'settings.inventory.aiAnswers.name': "Respostas de IA já geradas",
    'settings.inventory.aiAnswers.what': "O texto das explicações que você pediu, guardado para não pagar duas vezes pela mesma pergunta.",
    'settings.inventory.aiAnswers.why': "Para responder mais rápido e mais barato, e apagar tudo no momento em que você retirar o consentimento.",
    'settings.inventory.aiAnswers.where': "Configurações → Privacidade e consentimento (retirar o consentimento apaga)",
    'settings.inventory.usageConsent.name': "Se você compartilha dados de uso anônimos",
    'settings.inventory.usageConsent.what': "Um sim ou não neste dispositivo, um id aleatório para a visita no navegador (um por instalação nos apps de celular), e nenhum dos dois é ligado à sua conta.",
    'settings.inventory.usageConsent.why': "Para contar quais telas são abertas e onde as pessoas param, nunca o que você registrou.",
    'settings.inventory.usageConsent.where': "Configurações → Privacidade e consentimento (desligar interrompe)",
    'settings.inventory.connectedApps.name': "Chaves de apps conectados e a atividade delas",
    'settings.inventory.connectedApps.what': "Qual app está conectado, quais variáveis ele pode ler e o que a chave dele fez (ação, rastreador, dia — nunca um valor).",
    'settings.inventory.connectedApps.why': "Para você ver o que um app está fazendo e desconectá-lo em um toque.",
    'settings.inventory.connectedApps.where': "Configurações → Apps conectados",
    'settings.inventory.usageEvents.name': "Eventos de uso",
    'settings.inventory.usageEvents.what': "Uma linha por rastreador ou check-in criado, alterado ou excluído: o tipo de mudança, o id e quando.",
    'settings.inventory.usageEvents.why': "Para notar uma versão com problema e responder \"alguém está usando isso\" sem ler um valor.",
    'settings.inventory.usageEvents.where': "Excluído em um cronograma; nunca inclui o que você registrou",
    'settings.inventory.aiSpend.name': "Gasto diário com IA",
    'settings.inventory.aiSpend.what': "Quantas chamadas de IA foram feitas no dia e o custo aproximado, por conta.",
    'settings.inventory.aiSpend.why': "Para impedir que um loop fora de controle custe dinheiro e notar uma versão ruim cedo.",
    'settings.inventory.aiSpend.where': "Excluído em um cronograma; nenhum conteúdo de resposta",
    'settings.inventory.keys.name': "Chaves e o que cada chave fez",
    'settings.inventory.keys.what': "Um assistente ou app conectado, a chave dele, o que ele pode ler e uma linha por ação: o quê, qual rastreador, qual dia.",
    'settings.inventory.keys.why': "Para você ver o que tem acesso e revogar em um toque.",
    'settings.inventory.keys.where': "Configurações → Apps conectados e Configurações → Chaves de API",
    'settings.inventory.healthImport.name': "Conexões de importação de saúde",
    'settings.inventory.healthImport.what': "Qual dispositivo e fonte de saúde você conectou, o consentimento que deu e quando sincronizou pela última vez.",
    'settings.inventory.healthImport.why': "Dados de saúde só podem ser importados por uma conexão que você mesmo criou.",
    'settings.inventory.healthImport.where': "Configurações → Importação de saúde (desconectar remove)",
    'settings.inventory.studyConsent.name': "Consentimento de estudo, se você entrou em um",
    'settings.inventory.studyConsent.what': "Um registro de que você concordou com um estudo nomeado, quando, e se retirou o consentimento.",
    'settings.inventory.studyConsent.why': "O consentimento de pesquisa precisa ser auditável, e a retirada precisa ser comprovável.",
    'settings.inventory.studyConsent.where': "A página do estudo; fale conosco para retirar",
    'settings.inventory.shares.name': "Links de linha do tempo que você compartilhou",
    'settings.inventory.shares.what': "Qual parte da sua linha do tempo cada link mostra, quando ele expira e quantas vezes foi aberto.",
    'settings.inventory.shares.why': "Para você ver o que um profissional pode ler e revogar um link em um toque.",
    'settings.inventory.shares.where': "A linha do tempo; os links param de funcionar quando você revoga",
    'settings.inventoryPromise': "Isto é tudo o que guardamos sobre você. Exportar baixa tudo e Excluir conta remove tudo. Explicações por IA e importação de saúde só funcionam enquanto você consentiu com elas.",
  },
};

export default area;
