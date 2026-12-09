// Builds n8n/workflow.json from the node sources in n8n/nodes/.
// Run: node scripts/build-workflow.mjs
// The output holds credential NAMES only. Secrets are attached inside n8n.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const dir = new URL('../n8n/nodes/', import.meta.url);
const js = (f) => readFileSync(new URL(f, dir), 'utf8');
// Drop "--" comment lines so only the statement goes into the node.
const sql = (f) => js(f).split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').trim();

const CRED = {
  postgres: { postgres: { id: 'REPLACE_ME', name: 'Supabase Postgres' } },
  anthropic: { httpHeaderAuth: { id: 'REPLACE_ME', name: 'Anthropic' } },
  telegram: { telegramApi: { id: 'REPLACE_ME', name: 'Telegram' } },
};

let x = 0;
const node = (name, type, typeVersion, parameters, extra = {}, pos) => ({
  id: randomUUID(), name, type, typeVersion, parameters,
  position: pos ?? [(x += 220), 300], ...extra,
});
const code = (name, file, eachItem = false) =>
  node(name, 'n8n-nodes-base.code', 2, {
    ...(eachItem ? { mode: 'runOnceForEachItem' } : {}),
    jsCode: js(file),
  });
const pg = (name, file, params, extra = {}, pos) =>
  node(name, 'n8n-nodes-base.postgres', 2.5, {
    operation: 'executeQuery',
    query: sql(file),
    options: params ? { queryReplacement: `={{ [${params.join(', ')}] }}` } : {},
  }, { credentials: CRED.postgres, ...extra }, pos);

const nodes = [
  node('Daily 07:00', 'n8n-nodes-base.scheduleTrigger', 1.2,
    { rule: { interval: [{ field: 'days', triggerAtHour: 7 }] } }),
  pg('Load profile', 'load-profile.sql'),
  node('Arbeitnow', 'n8n-nodes-base.httpRequest', 4.2,
    { url: 'https://www.arbeitnow.com/api/job-board-api', options: {} }),
  code('Normalize + filter', 'normalize.js'),
  pg('Insert if new', 'insert-new.sql',
    ['$json.id', '$json.company', '$json.title', '$json.location', '$json.remote',
     '$json.url', '$json.source', '$json.posted_at', '$json.description', '$json.track'],
    { alwaysOutputData: true }),
  node('Has new job?', 'n8n-nodes-base.if', 2, {
    conditions: {
      options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
      conditions: [{
        id: randomUUID(), leftValue: '={{ $json.id }}', rightValue: '',
        operator: { type: 'string', operation: 'notEmpty', singleValue: true },
      }],
      combinator: 'and',
    },
    options: {},
  }),
];
x += 0;
nodes.push(
  { ...code('Build Claude request', 'claude-body.js', true), position: [x + 220, 200] },
  node('Claude score', 'n8n-nodes-base.httpRequest', 4.2, {
    method: 'POST',
    url: 'https://api.anthropic.com/v1/messages',
    authentication: 'genericCredentialType',
    genericAuthType: 'httpHeaderAuth',
    sendHeaders: true,
    headerParameters: { parameters: [
      { name: 'anthropic-version', value: '2026-10-21' },
      { name: 'content-type', value: 'application/json' },
    ] },
    sendBody: true,
    specifyBody: 'json',
    jsonBody: '={{ JSON.stringify($json.claudeBody) }}',
    options: { batching: { batch: { batchSize: 1, batchInterval: 1000 } } },
  }, { credentials: CRED.anthropic }, [x + 440, 200]),
  { ...code('Parse score', 'parse-score.js', true), position: [x + 660, 200] },
  pg('Save score', 'update-score.sql',
    ['$json.id', '$json.score', '$json.reason', '$json.resume_variant',
     'JSON.stringify($json.red_flags)', '$json.skip_reason'], {}, [x + 880, 200]),
  { ...code('Build Telegram message', 'telegram-message.js'), position: [x + 1100, 400] },
  node('Send Telegram', 'n8n-nodes-base.telegram', 1.2, {
    chatId: 'YOUR_CHAT_ID',
    text: '={{ $json.text }}',
    additionalFields: { parse_mode: 'HTML', appendAttribution: false },
  }, { credentials: CRED.telegram }, [x + 1320, 300]),
  pg('Log run', 'log-run.sql', ['$json.fetched_count', '$json.added_count'], {}, [x + 1320, 500]),
);

// Fixed canvas layout (screenshot friendly): main line y=300, scoring branch y=140.
const LAYOUT = {
  'Daily 07:00': [0, 300], 'Load profile': [220, 300], 'Arbeitnow': [440, 300],
  'Normalize + filter': [660, 300], 'Insert if new': [880, 300], 'Has new job?': [1100, 300],
  'Build Claude request': [1320, 140], 'Claude score': [1540, 140], 'Parse score': [1760, 140],
  'Save score': [1980, 140], 'Build Telegram message': [2200, 300],
  'Send Telegram': [2420, 220], 'Log run': [2420, 400],
};
for (const n of nodes) n.position = LAYOUT[n.name];

const main = (...targets) => ({ main: targets.map((t) => (Array.isArray(t) ? t : [t]).map((n) => ({ node: n, type: 'main', index: 0 }))) });
const connections = {
  'Daily 07:00': main('Load profile'),
  'Load profile': main('Arbeitnow'),
  'Arbeitnow': main('Normalize + filter'),
  'Normalize + filter': main('Insert if new'),
  'Insert if new': main('Has new job?'),
  'Has new job?': main('Build Claude request', 'Build Telegram message'), // true, false
  'Build Claude request': main('Claude score'),
  'Claude score': main('Parse score'),
  'Parse score': main('Save score'),
  'Save score': main('Build Telegram message'),
  'Build Telegram message': main(['Send Telegram', 'Log run']),
};

const workflow = {
  name: 'Job Radar: daily scan',
  nodes,
  connections,
  settings: { executionOrder: 'v1', timezone: 'Europe/Berlin' },
  pinData: {},
};
writeFileSync(new URL('../n8n/workflow.json', import.meta.url), JSON.stringify(workflow, null, 2) + '\n');
console.log(`n8n/workflow.json: ${nodes.length} nodes`);
