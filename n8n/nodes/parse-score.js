// n8n Code node "Parse score" (Mode: Run Once for Each Item).
// Input: the Claude API response. Pairs it back with the job id from "Build Claude request".

const res = $json;
const id = $('Build Claude request').item.json.id;

if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
  return { json: { id, score: null, reason: `Not scored (${res.stop_reason})`,
    resume_variant: null, red_flags: [], skip_reason: '' } };
}

const textBlock = (res.content || []).find((b) => b.type === 'text');
const parsed = JSON.parse(textBlock.text);   // structured outputs guarantee valid JSON
const score = Math.max(0, Math.min(100, parsed.score));

return { json: { id, ...parsed, score } };
