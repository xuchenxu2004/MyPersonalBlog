// Public questions are compiled separately from per-browser responses.
export const storagePrefix = 'knowledge.ielts.v1.';
export function grade(parts, responses) {
  const normal = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return parts.map((part, i) => normal(responses[i])
    ? part.valid.some(key => normal(key) === normal(responses[i])) : null);
}
export function filterBank(bank, states, view, filter, query) {
  const term = query.trim().toLowerCase();
  return bank.filter(q => {
    if (view === 'mistakes' ? states[q.id]?.review !== filter : q.skill !== view) return false;
    return !term || [q.id, q.title, q.prompt, ...(q.parts || []).map(p => p.label)]
      .some(v => v.toLowerCase().includes(term));
  });
}
export function readEntry(raw) {
  const value = JSON.parse(raw || '{}') ?? {};
  return {
    answers: Array.isArray(value.answers) ? value.answers.map(String) : [],
    note: typeof value.note === 'string' ? value.note : '',
    review: ['wrong','mastered'].includes(value.review) ? value.review : '',
    done: value.done === true
  };
}
