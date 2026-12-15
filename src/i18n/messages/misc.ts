import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'misc.cookies.text': 'We use essential cookies to keep you signed in and secure your session.',
    'misc.cookies.learnMore': 'Learn more',
    'misc.cookies.accept': 'Got it',
    'misc.error.title': 'Well, that was an outlier.',
    'misc.error.body':
      'Your logged entries are safe — this looks like a brief hiccup. Try again, or head back to your dashboard.',
    'misc.error.retry': 'Try again',
    'misc.error.dashboard': 'Go to dashboard',
    'misc.verify.back': '← Lab (Advanced)',
    'misc.verify.kicker': 'Verifiable research',
    'misc.verify.title': 'Verify an experiment record',
    'misc.verify.body':
      'Check that a frozen plan and its results match their signed hashes. A signature proves content integrity; it does not prove that a finding is true or medically valid.',
    'misc.verify.label': 'Proof bundle JSON',
    'misc.verify.placeholder': 'Paste the proof bundle exported from Lab',
    'misc.verify.hint':
      'Verification sends this bundle to Datalyst. Paste only records you are authorized to share. Offchain verification needs no wallet or network transaction.',
    'misc.verify.checking': 'Checking…',
    'misc.verify.submit': 'Verify content integrity',
    'misc.verify.valid': 'Content integrity verified',
    'misc.verify.failed': 'Verification failed',
    'misc.verify.signerMatches': 'Signer matches the configured Datalyst signer.',
    'misc.verify.signerUntrusted':
      'Signer identity is not trusted by this Datalyst instance. A valid signature alone does not establish identity.',
    'misc.verify.prereg': 'Registered plan',
    'misc.verify.results': 'Frozen results',
    'misc.verify.offchain': 'Offchain signature; no independent timestamp',
    'misc.verify.onchain': 'Base onchain record',
    'misc.verify.signer': 'Signer: {signer}',
    'misc.verify.uid': 'UID: {uid}',
    'misc.verify.unavailable': 'Verification is unavailable. Please try again.',
    'misc.tooltip.moreInfo': 'More info',
    'misc.skeleton.loadingDashboard': 'Loading dashboard',
    'misc.skeleton.loadingDashboardLong': 'Loading dashboard…',
    'misc.offline.opening': 'Opening Datalyst…',
    'misc.offline.open': 'Open Datalyst',
    'misc.offline.retry': 'Retry',
    'misc.offline.offline': 'You are offline. Check your connection and try again.',
  },
  'pt-BR': {
    'misc.cookies.text':
      'Usamos cookies essenciais para manter você conectado e proteger sua sessão.',
    'misc.cookies.learnMore': 'Saiba mais',
    'misc.cookies.accept': 'Entendi',
    'misc.error.title': 'Ops, isso saiu fora da curva.',
    'misc.error.body':
      'Seus registros estão salvos — parece só um tropeço momentâneo. Tente de novo ou volte para o painel.',
    'misc.error.retry': 'Tentar de novo',
    'misc.error.dashboard': 'Ir para o painel',
    'misc.verify.back': '← Lab (avançado)',
    'misc.verify.kicker': 'Pesquisa verificável',
    'misc.verify.title': 'Verificar um registro de experimento',
    'misc.verify.body':
      'Confira se um plano congelado e seus resultados correspondem aos hashes assinados. Uma assinatura prova a integridade do conteúdo; não prova que um achado seja verdadeiro ou clinicamente válido.',
    'misc.verify.label': 'JSON do pacote de provas',
    'misc.verify.placeholder': 'Cole o pacote de provas exportado do Lab',
    'misc.verify.hint':
      'A verificação envia este pacote ao Datalyst. Cole apenas registros que você tem autorização para compartilhar. A verificação offchain não precisa de carteira nem de transação na rede.',
    'misc.verify.checking': 'Verificando…',
    'misc.verify.submit': 'Verificar integridade do conteúdo',
    'misc.verify.valid': 'Integridade do conteúdo verificada',
    'misc.verify.failed': 'Falha na verificação',
    'misc.verify.signerMatches': 'O signatário corresponde ao signatário configurado do Datalyst.',
    'misc.verify.signerUntrusted':
      'A identidade do signatário não é confiável nesta instância do Datalyst. Uma assinatura válida sozinha não estabelece identidade.',
    'misc.verify.prereg': 'Plano registrado',
    'misc.verify.results': 'Resultados congelados',
    'misc.verify.offchain': 'Assinatura offchain; sem carimbo de tempo independente',
    'misc.verify.onchain': 'Registro onchain de base',
    'misc.verify.signer': 'Signatário: {signer}',
    'misc.verify.uid': 'UID: {uid}',
    'misc.verify.unavailable': 'A verificação está indisponível. Tente de novo.',
    'misc.tooltip.moreInfo': 'Mais informações',
    'misc.skeleton.loadingDashboard': 'Carregando o painel',
    'misc.skeleton.loadingDashboardLong': 'Carregando o painel…',
    'misc.offline.opening': 'Abrindo o Datalyst…',
    'misc.offline.open': 'Abrir o Datalyst',
    'misc.offline.retry': 'Tentar de novo',
    'misc.offline.offline': 'Você está offline. Verifique sua conexão e tente de novo.',
  },
};

export default area;
