// n8n Code node "Build Claude request" (Mode: Run Once for Each Item).
// Builds the Messages API body. The API key is NOT here: it lives in an n8n
// Header Auth credential attached to the HTTP Request node.

// Profile and personal rules come from the `profile` table (node "Load profile"),
// so this public file holds no personal details.
const { resume_text: PROFILE, rules_text: PERSONAL_RULES } = $('Load profile').first().json;

const RULES = `Score how well the job fits the candidate, 0 to 100.
- List every plausible software engineering role; score low fits honestly instead of skipping.
- skip_reason: "Not software" for non engineering roles, or a label from the rules below; otherwise "".
- A missing required language (for example Go) is a red flag, not a skip.
- reason: one or two plain sentences, concrete (stack match, seniority, language).
${PERSONAL_RULES || ''}`;

const job = $json;
const jobText = `Company: ${job.company}
Title: ${job.title}
Location: ${job.location}${job.remote ? ' (remote)' : ''} [track: ${job.track}]
URL: ${job.url}

Description:
${job.description}`;

return {
  json: {
    id: job.id,
    claudeBody: {
      model: 'claude-haiku-5-5',
      max_tokens: 2000,
      output_config: {
        effort: 'low',
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: {
              score: { type: 'integer' },
              reason: { type: 'string' },
              resume_variant: { type: 'string', enum: ['android', 'mobile_rn', 'backend', 'fullstack'] },
              red_flags: { type: 'array', items: { type: 'string' } },
              skip_reason: { type: 'string' },
            },
            required: ['score', 'reason', 'resume_variant', 'red_flags', 'skip_reason'],
            additionalProperties: false,
          },
        },
      },
      system: `${PROFILE}\n\n${RULES}`,
      messages: [{ role: 'user', content: jobText }],
    },
  },
};
