// n8n Code node "Normalize + filter" (Mode: Run Once for All Items).
// Input: the Arbeitnow response ({ data: [...] }). Output: one item per relevant job.

const ROLE_WORDS = [
  'android', 'kotlin', 'mobile', 'ios', 'react native', 'flutter',
  'backend', 'back-end', 'full stack', 'fullstack', 'full-stack',
  'software engineer', 'software developer', 'java', 'typescript', 'node',
];
// Companies to skip come from the `profile` table (node "Load profile").
const blocked = $('Load profile').first().json.blocked_companies;
const BLOCKED_COMPANIES = (Array.isArray(blocked) ? blocked : []).map((c) => c.toLowerCase());

// Germany = German country name, state or big city in the location; empty = unknown, kept as germany.
const GERMANY_WORDS = [
  'germany', 'deutschland', 'berlin', 'hamburg', 'münchen', 'munich', 'köln', 'cologne',
  'frankfurt', 'stuttgart', 'düsseldorf', 'leipzig', 'dresden', 'hannover', 'nürnberg',
  'bremen', 'essen', 'dortmund', 'bonn', 'karlsruhe', 'mannheim', 'potsdam', 'bayern',
  'baden-württemberg', 'hessen', 'nordrhein-westfalen', 'niedersachsen', 'sachsen', 'brandenburg',
];
const trackFor = (location) => {
  const l = (location || '').toLowerCase();
  if (!l || l === 'remote' || GERMANY_WORDS.some((w) => l.includes(w))) return 'germany';
  return 'europe';
};

const stripHtml = (html) =>
  (html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();

const jobs = $input.first().json.data || [];
const out = [];

for (const j of jobs) {
  const title = (j.title || '').toLowerCase();
  const company = (j.company_name || '').toLowerCase();
  if (!ROLE_WORDS.some((w) => title.includes(w))) continue;
  if (BLOCKED_COMPANIES.some((c) => company === c || company.startsWith(c + ' '))) continue;

  out.push({
    json: {
      id: `arbeitnow:${j.slug}`,
      company: j.company_name,
      title: j.title,
      location: j.location || (j.remote ? 'Remote' : ''),
      remote: !!j.remote,
      track: trackFor(j.location),
      url: j.url,
      source: 'arbeitnow',
      posted_at: j.created_at ? new Date(j.created_at * 1000).toISOString() : null,
      description: stripHtml(j.description).slice(0, 6000),
      tags: j.tags || [],
    },
  });
}

return out;
