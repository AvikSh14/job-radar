// n8n Code node "Build Telegram message" (Mode: Run Once for All Items).
// Input: rows returned by "Save score". Sends top matches first.

const rows = $input.all().map((i) => i.json).filter((r) => r.id);
const kept = rows.filter((r) => r.status !== 'skipped').sort((a, b) => (b.fit_score ?? 0) - (a.fit_score ?? 0));
const skipped = rows.length - kept.length;

const esc = (s) => String(s ?? '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
const lines = kept.slice(0, 10).map((r) =>
  `<b>${r.fit_score ?? '?'}</b> <a href="${esc(r.url)}">${esc(r.title)}</a> · ${esc(r.company)} (${esc(r.resume_variant)})`);

const text = rows.length === 0
  ? 'Job Radar: no new jobs today.'
  : `Job Radar: ${kept.length} new, ${skipped} skipped\n\n${lines.join('\n')}` +
    (kept.length > 10 ? `\n…and ${kept.length - 10} more` : '');

const fetched = $('Normalize + filter').all().length;
return [{ json: { text, fetched_count: fetched, added_count: rows.length } }];
