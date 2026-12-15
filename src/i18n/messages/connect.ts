import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'connect.invalid.title': 'This link cannot be used',
    'connect.invalid.default': 'This connection link is not valid.',
    'connect.invalid.help':
      'Ask the app for a new connect link, or start again from its settings.',
    'connect.kicker': 'Connect an app',
    'connect.write.title': 'What it will write',
    'connect.write.measured': 'measured',
    'connect.write.note':
      'These are new trackers owned by the app. It cannot write to any of yours.',
    'connect.read.title': 'What it may read',
    'connect.read.body':
      'Nothing unless you tick it. A ticked variable is readable for every day it exists, and can be changed or removed later in Settings.',
    'connect.read.empty': 'You have no trackers yet, so there is nothing to share.',
    'connect.never.title': 'What it never gets',
    'connect.never.body':
      'Your name, your email, your other trackers, notes, experiments, patterns and export. The key it receives works only for its own trackers and the variables you ticked.',
    'connect.never.cloud':
      'Your check-ins stay on this server. {app} reads them through the app API only.',
    'connect.error.generic': 'Could not connect the app.',
    'connect.actions.approve': 'Approve',
    'connect.actions.connecting': 'Connecting…',
    'connect.actions.shareAll': 'Share every tracker instead',
    'connect.footer.disconnect':
      'You can disconnect {app} at any time in Settings → Connected apps.',
    'connect.footer.settingsLink': 'Settings',
  },
  'pt-BR': {
    'connect.invalid.title': 'Este link não pode ser usado',
    'connect.invalid.default': 'Este link de conexão não é válido.',
    'connect.invalid.help':
      'Peça um novo link de conexão ao aplicativo, ou comece de novo nas configurações dele.',
    'connect.kicker': 'Conectar um aplicativo',
    'connect.write.title': 'O que ele vai escrever',
    'connect.write.measured': 'medido',
    'connect.write.note':
      'Estes são rastreadores novos, do aplicativo. Ele não pode escrever em nenhum dos seus.',
    'connect.read.title': 'O que ele pode ler',
    'connect.read.body':
      'Nada até você marcar. Uma variável marcada fica legível por todos os dias em que existe, e pode ser alterada ou removida depois em Configurações.',
    'connect.read.empty':
      'Você ainda não tem rastreadores, então não há nada para compartilhar.',
    'connect.never.title': 'O que ele nunca recebe',
    'connect.never.body':
      'Seu nome, seu e-mail, seus outros rastreadores, notas, experimentos, padrões e exportação. A chave que ele recebe funciona apenas para os rastreadores dele e para as variáveis que você marcou.',
    'connect.never.cloud':
      'Seus check-ins ficam neste servidor. {app} só os lê pela API de aplicativos.',
    'connect.error.generic': 'Não foi possível conectar o aplicativo.',
    'connect.actions.approve': 'Aprovar',
    'connect.actions.connecting': 'Conectando…',
    'connect.actions.shareAll': 'Compartilhar todos os rastreadores',
    'connect.footer.disconnect':
      'Você pode desconectar {app} a qualquer momento em Configurações → Aplicativos conectados.',
    'connect.footer.settingsLink': 'Configurações',
  },
};

export default area;
