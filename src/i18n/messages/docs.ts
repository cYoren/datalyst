import type { AreaMessages } from './types';

const area: AreaMessages = {
  en: {
    'docs.meta.title': 'Agent API Documentation | Datalyst',
    'docs.meta.description':
      'API documentation for reading symptoms and habits, logging check-ins, and running personal experiments.',
    'docs.title': 'Datalyst Agent API',
    'docs.lede': 'Run scientifically rigorous N=1 experiments for your users',
    'docs.quickStart.title': 'Quick start',
    'docs.quickStart.step1Title': '1. Get an API Key',
    'docs.quickStart.step1Before': 'Create one in',
    'docs.quickStart.step1Settings': 'Settings',
    'docs.quickStart.step1After':
      'under API keys and agents. Choose read only, or read and write. The key is shown once; Datalyst stores only a hash.',
    'docs.quickStart.step2Title': '2. List Available Protocols',
    'docs.quickStart.step3Title': '3. Start a Trial',
    'docs.quickStart.step4Title': '4. Log Daily Data',
    'docs.quickStart.step5Title': '5. Get Results',
    'docs.curl.title': 'Example cURL commands',
    'docs.curl.invalidKey': 'Invalid API key (401)',
    'docs.curl.validation': 'Validation error (400)',
    'docs.curl.rateLimit': 'Rate limit headers',
    'docs.curl.rateLimitBefore': 'Check',
    'docs.curl.rateLimitComma': ',',
    'docs.curl.rateLimitAnd': ', and',
    'docs.curl.rateLimitAfter': 'in the response headers.',
    'docs.auth.title': 'Authentication',
    'docs.auth.before': 'All API requests require your key in an',
    'docs.auth.middle': 'header (or',
    'docs.auth.after':
      '). Write endpoints need a key with the write scope. Revoked keys stop working immediately.',
    'docs.endpoints.title': 'Endpoints',
    'docs.endpoints.protocols':
      'List all available experiment protocols. Use these to start trials.',
    'docs.endpoints.trial':
      'Start a new trial from a protocol. Returns the trial ID and logging schema.',
    'docs.endpoints.log':
      'Log data entries for a trial. Validates against the protocol schema.',
    'docs.endpoints.results':
      'Get statistical results, rigor score, and blockchain verification for a trial.',
    'docs.endpoints.body': 'Body:',
    'docs.proof.title': 'Proof verification',
    'docs.proof.before': 'All experiment results are attested on',
    'docs.proof.middle': 'using the',
    'docs.proof.after':
      '. Users don\u2019t need wallets; the platform signs on their behalf.',
    'docs.proof.schemaUid': 'Schema UID:',
    'docs.openapi.title': 'OpenAPI specification',
    'docs.openapi.body':
      'For AI agents and tooling, the full OpenAPI 3.0 spec is available at:',
    'docs.rate.title': 'Rate Limits',
    'docs.rate.endpoint': 'Endpoint',
    'docs.rate.limit': 'Limit',
    'docs.rate.allEndpoints': 'All endpoints',
    'docs.rate.perMinute': '{n} requests/minute',
    'docs.rate.note':
      'Some API keys may be provisioned with lower limits. Use response headers to monitor remaining quota.',
    'docs.footer.questions': 'Questions? Contact',
    'docs.mcp.title': 'Connect an agent (MCP)',
    'docs.mcp.body':
      'Datalyst runs a remote MCP server, so Claude, Codex, Muse, Grok, Cursor and other agents can read your trackers, create and update them, check today\u2019s Check-in, log values and run Lab experiments for you. Every call only sees the data of the account that owns the key.',
    'docs.mcp.serverUrlBefore': 'Server URL:',
    'docs.mcp.serverUrlMiddle': '(Streamable HTTP). Create a key in',
    'docs.mcp.serverUrlSettings': 'Settings',
    'docs.mcp.serverUrlAfter1': ', then replace',
    'docs.mcp.serverUrlAfter2': 'below.',
    'docs.mcp.claudeDesktopBefore': 'Add this to',
    'docs.mcp.claudeDesktopAfter':
      '(Settings, Developer, Edit Config) and restart Claude. It uses the mcp-remote bridge, which needs Node.js.',
    'docs.mcp.cursorBefore': 'Add this to',
    'docs.mcp.cursorMiddle1': '(or',
    'docs.mcp.cursorMiddle2': 'in a project you do not commit secrets from).',
    'docs.mcp.chatgpt': 'ChatGPT and the OpenAI API',
    'docs.mcp.chatgptBody':
      'ChatGPT\u2019s in-app connectors currently accept only OAuth or no authentication, so they cannot send a Datalyst key yet. With the OpenAI Responses API you can pass the key as a header:',
    'docs.mcp.tools': 'Tools',
    'docs.mcp.toolsNote':
      'Keep keys out of URLs, shared repos and screenshots. If a key leaks, revoke it in Settings; it stops working on the next request.',
    'docs.mcp.museBody':
      'Muse has no form for adding an MCP server. Ask it in chat to create a custom connector for the Datalyst MCP server. It asks for the key in a secure credentials prompt — never paste it in chat.',
    'docs.mcp.museCodeBody': 'Add this to your Muse Code settings file:',
    'docs.mcp.codexBody': 'Export the key as DATALYST_API_KEY first (in your shell profile), then run:',
    'docs.mcp.grokBody':
      'Grok takes a custom connector URL and a header field. Add the URL, then the header below. A key in the URL is never accepted. Or use the Grok CLI:',
    'docs.mcp.localNote':
      'Web agents cannot reach a self-hosted server on localhost; use the public URL above or a public address.',
    'docs.mcp.tool.listTrackers': 'Your trackers and the variables each one records',
    'docs.mcp.tool.getToday': 'Check-in status for a given local date',
    'docs.mcp.tool.logCheckin': 'Record one value for one day (write scope)',
    'docs.mcp.tool.getEntries': 'Logged entries for a date range',
    'docs.mcp.tool.getCorrelations': 'Significant correlations from the Datalyst stats engine',
    'docs.mcp.tool.listExperiments': 'Your Lab experiments',
    'docs.mcp.tool.createExperiment':
      'Start a Lab experiment with a randomized schedule (write scope)',
    'docs.mcp.tool.getExperimentResults': 'Results and interpretation for one experiment',
    'docs.mcp.tool.exportData': 'Full JSON export of your account',
    'docs.mcp.tool.listTemplates': 'Your saved tracker templates and their variables',
    'docs.mcp.tool.getInsights': 'AI explanation of your correlations (needs AI insights on)',
    'docs.mcp.tool.completeExperiment': 'Complete an ACTIVE experiment and freeze its results (write scope)',
    'docs.mcp.tool.createTrackerFromTemplate': 'Create a tracker from a saved template (write scope)',
    'docs.mcp.tool.updateTracker': 'Rename, reschedule or change a tracker and its variables (write scope)',
    'docs.mcp.tool.archiveTracker': 'Archive a tracker; entries are kept (write scope)',
    'docs.mcp.tool.saveTemplateFromTracker': 'Save a tracker as a reusable template (write scope)',
    'docs.mcp.tool.logCheckins': 'Log several values for one day in one call (write scope)',
    'docs.mcp.tool.updateEntry': 'Correct one logged entry (write scope)',
    'docs.mcp.tool.archiveExperiment': 'Archive an experiment; data and results are kept (write scope)',
  },
  'pt-BR': {
    'docs.meta.title': 'Documentação da API para agentes | Datalyst',
    'docs.meta.description':
      'Documentação da API para ler sintomas e hábitos, registrar check-ins e rodar experimentos pessoais.',
    'docs.title': 'API do Datalyst para agentes',
    'docs.lede': 'Rode experimentos N=1 cientificamente rigorosos para seus usuários',
    'docs.quickStart.title': 'Início rápido',
    'docs.quickStart.step1Title': '1. Obtenha uma chave de API',
    'docs.quickStart.step1Before': 'Crie uma em',
    'docs.quickStart.step1Settings': 'Configurações',
    'docs.quickStart.step1After':
      'em Chaves de API e agentes. Escolha somente leitura, ou leitura e escrita. A chave aparece uma única vez; o Datalyst guarda apenas um hash.',
    'docs.quickStart.step2Title': '2. Liste os protocolos disponíveis',
    'docs.quickStart.step3Title': '3. Inicie um ensaio',
    'docs.quickStart.step4Title': '4. Registre os dados diários',
    'docs.quickStart.step5Title': '5. Veja os resultados',
    'docs.curl.title': 'Comandos cURL de exemplo',
    'docs.curl.invalidKey': 'Chave de API inválida (401)',
    'docs.curl.validation': 'Erro de validação (400)',
    'docs.curl.rateLimit': 'Cabeçalhos de limite de uso',
    'docs.curl.rateLimitBefore': 'Confira',
    'docs.curl.rateLimitComma': ',',
    'docs.curl.rateLimitAnd': 'e',
    'docs.curl.rateLimitAfter': 'nos cabeçalhos da resposta.',
    'docs.auth.title': 'Autenticação',
    'docs.auth.before': 'Todas as requisições à API exigem sua chave no cabeçalho',
    'docs.auth.middle': '(ou',
    'docs.auth.after':
      '). Endpoints de escrita precisam de uma chave com o escopo de escrita. Chaves revogadas param de funcionar imediatamente.',
    'docs.endpoints.title': 'Endpoints',
    'docs.endpoints.protocols':
      'Lista todos os protocolos de experimento disponíveis. Use-os para iniciar ensaios.',
    'docs.endpoints.trial':
      'Inicia um novo ensaio a partir de um protocolo. Retorna o ID do ensaio e o schema de registro.',
    'docs.endpoints.log':
      'Registra entradas de dados de um ensaio. Valida contra o schema do protocolo.',
    'docs.endpoints.results':
      'Retorna os resultados estatísticos, a pontuação de rigor e a verificação em blockchain de um ensaio.',
    'docs.endpoints.body': 'Corpo:',
    'docs.proof.title': 'Verificação da prova',
    'docs.proof.before': 'Todos os resultados de experimentos são atestados na',
    'docs.proof.middle': 'usando o',
    'docs.proof.after':
      '. Os usuários não precisam de carteira; a plataforma assina em nome deles.',
    'docs.proof.schemaUid': 'UID do schema:',
    'docs.openapi.title': 'Especificação OpenAPI',
    'docs.openapi.body':
      'Para agentes de IA e ferramentas, a especificação OpenAPI 3.0 completa está disponível em:',
    'docs.rate.title': 'Limites de uso',
    'docs.rate.endpoint': 'Endpoint',
    'docs.rate.limit': 'Limite',
    'docs.rate.allEndpoints': 'Todos os endpoints',
    'docs.rate.perMinute': '{n} requisições/minuto',
    'docs.rate.note':
      'Algumas chaves de API podem ser provisionadas com limites menores. Use os cabeçalhos da resposta para acompanhar a cota restante.',
    'docs.footer.questions': 'Dúvidas? Escreva para',
    'docs.mcp.title': 'Conecte um agente (MCP)',
    'docs.mcp.body':
      'O Datalyst roda um servidor MCP remoto, então Claude, Codex, Muse, Grok, Cursor e outros agentes podem ler seus rastreadores, criar e atualizar rastreadores, consultar o check-in de hoje, registrar valores e rodar experimentos do Lab para você. Cada chamada vê apenas os dados da conta dona da chave.',
    'docs.mcp.serverUrlBefore': 'URL do servidor:',
    'docs.mcp.serverUrlMiddle': '(Streamable HTTP). Crie uma chave em',
    'docs.mcp.serverUrlSettings': 'Configurações',
    'docs.mcp.serverUrlAfter1': ', depois substitua',
    'docs.mcp.serverUrlAfter2': 'abaixo.',
    'docs.mcp.claudeDesktopBefore': 'Adicione isto ao',
    'docs.mcp.claudeDesktopAfter':
      '(Settings, Developer, Edit Config) e reinicie o Claude. Ele usa a ponte mcp-remote, que precisa do Node.js.',
    'docs.mcp.cursorBefore': 'Adicione isto ao',
    'docs.mcp.cursorMiddle1': '(ou',
    'docs.mcp.cursorMiddle2': 'em um projeto do qual você não envia segredos ao repositório).',
    'docs.mcp.chatgpt': 'ChatGPT e a API da OpenAI',
    'docs.mcp.chatgptBody':
      'Os conectores internos do ChatGPT hoje aceitam apenas OAuth ou nenhuma autenticação, então ainda não conseguem enviar uma chave do Datalyst. Com a API Responses da OpenAI você pode passar a chave como cabeçalho:',
    'docs.mcp.tools': 'Ferramentas',
    'docs.mcp.toolsNote':
      'Mantenha as chaves fora de URLs, repositórios compartilhados e capturas de tela. Se uma chave vazar, revogue-a em Configurações; ela para de funcionar na próxima requisição.',
    'docs.mcp.museBody':
      'O Muse não tem formulário para adicionar um servidor MCP. Peça a ele no chat para criar um conector personalizado para o servidor MCP do Datalyst. Ele pede a chave em um prompt seguro de credenciais — nunca a cole no chat.',
    'docs.mcp.museCodeBody': 'Adicione isto ao arquivo de configurações do Muse Code:',
    'docs.mcp.codexBody': 'Primeiro exporte a chave como DATALYST_API_KEY (no seu perfil de shell) e execute:',
    'docs.mcp.grokBody':
      'O Grok aceita uma URL de conector personalizado e um campo de cabeçalho. Adicione a URL e, depois, o cabeçalho abaixo. Uma chave na URL nunca é aceita. Ou use o CLI do Grok:',
    'docs.mcp.localNote':
      'Agentes na web não alcançam um servidor self-hosted em localhost; use a URL pública acima ou um endereço público.',
    'docs.mcp.tool.listTrackers': 'Seus rastreadores e as variáveis que cada um registra',
    'docs.mcp.tool.getToday': 'Status do check-in para uma data local',
    'docs.mcp.tool.logCheckin': 'Registra um valor para um dia (escopo de escrita)',
    'docs.mcp.tool.getEntries': 'Entradas registradas em um intervalo de datas',
    'docs.mcp.tool.getCorrelations': 'Correlações significativas do motor de estatísticas do Datalyst',
    'docs.mcp.tool.listExperiments': 'Seus experimentos do Lab',
    'docs.mcp.tool.createExperiment':
      'Inicia um experimento do Lab com agenda randomizada (escopo de escrita)',
    'docs.mcp.tool.getExperimentResults': 'Resultados e interpretação de um experimento',
    'docs.mcp.tool.exportData': 'Exportação completa do JSON da sua conta',
    'docs.mcp.tool.listTemplates': 'Seus modelos de rastreador salvos e suas variáveis',
    'docs.mcp.tool.getInsights': 'Explicação da IA sobre suas correlações (requer insights de IA ativados)',
    'docs.mcp.tool.completeExperiment': 'Conclui um experimento ATIVO e congela seus resultados (escopo de escrita)',
    'docs.mcp.tool.createTrackerFromTemplate': 'Cria um rastreador a partir de um modelo salvo (escopo de escrita)',
    'docs.mcp.tool.updateTracker': 'Renomeia, reagenda ou altera um rastreador e suas variáveis (escopo de escrita)',
    'docs.mcp.tool.archiveTracker': 'Arquiva um rastreador; as entradas são mantidas (escopo de escrita)',
    'docs.mcp.tool.saveTemplateFromTracker': 'Salva um rastreador como modelo reutilizável (escopo de escrita)',
    'docs.mcp.tool.logCheckins': 'Registra vários valores de um dia em uma chamada (escopo de escrita)',
    'docs.mcp.tool.updateEntry': 'Corrige um registro (escopo de escrita)',
    'docs.mcp.tool.archiveExperiment': 'Arquiva um experimento; dados e resultados são mantidos (escopo de escrita)',
  },
};

export default area;
