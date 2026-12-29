// Pure logic shared by the API, the UI and the tests. The model proposes; this code decides.
export const LIMIT = 8000;

export const TOPICS = {
  purpose: ['Project purpose', 'What is the website for, and who will use it?', 9],
  features: ['Pages and features', 'Which pages and features must be in the first version?', 8],
  content: ['Content owner', 'Who will provide the text, images and product data?', 4],
  deadline: ['Deadline', 'By what date do you need it live?', 6],
  budget: ['Budget', 'What is the budget, and in which currency?', 5],
  acceptance: ['Definition of done', 'What must work for you to accept the project as finished?', 3],
};

// trigger wording -> a decision that blocks part of the build
export const RULES = [
  { topic: 'prescription', trigger: /\b(medical|medicines?|pharmacy|chemist|drug ?store)\b/i, label: 'Prescription handling', question: 'How will prescriptions be handled?', blocks: 'order fulfilment' },
  { topic: 'delivery_area', trigger: /\b(deliver(y|ies|ed|s)?|shipping)\b/i, label: 'Delivery area', question: 'Which area do you deliver to?', blocks: 'order acceptance' },
  { topic: 'payment', trigger: /\b(payments?|pay online|checkout|upi|e-?commerce|q ?-?commerce|sell(ing)? online)\b/i, label: 'Payment method', question: 'How will customers pay, and how are refunds handled?', blocks: 'checkout' },
  { topic: 'roles', trigger: /\b(log ?-?in|sign ?-?(in|up)|accounts?|admin|dashboard|members?)\b/i, label: 'User roles', question: 'Who can sign in, and what can each type of user do?', blocks: 'access control' },
  { topic: 'stock_source', trigger: /\b(stock|inventory)\b/i, label: 'Stock data source', question: 'Where does the starting stock data come from, and who updates it?', blocks: 'stock tracking' },
];

const HEDGE = /\b(maybe|perhaps|possibly|probably|might|may|could|not sure|unsure|ideally|if possible|or so|something like|i think|i guess|tbd|later)\b/i;
// Words that sound like requirements but cannot be tested or scheduled.
const VAGUE = /\b(modern|simple|asap|as soon as possible|quick(ly)?|soon|fast|nice|good|better|beautiful|attractive|professional|clean|user[- ]friendly|easy|cheap|affordable|reasonable|not too expensive)\b/gi;
export const MAX_QUESTIONS = 5;
const NEGATION = /\b(no|not|never|without|don'?t|doesn'?t|won'?t|can'?t|isn'?t|aren'?t)\b/i;

const norm = (s) => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const clauses = (text) => norm(text).split(/[.!?;](?=\s|$)|\n|\bbut\b/).map((c) => c.trim()).filter(Boolean);
const numbers = (s) => String(s ?? '').replace(/(\d),(?=\d)/g, '$1').match(/\d+/g) ?? [];

/** The exact wording from the source, or null if it is not there (whole words only). */
export function findQuote(quote, source) {
  const q = String(quote ?? '').trim();
  if (!q) return null;
  const pattern = q.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['\u2018\u2019]/g, "['\u2018\u2019]").replace(/["\u201C\u201D]/g, '["\u201C\u201D]')).join('\\s+');
  const start = /^\w/.test(q) ? '(?<!\\w)' : '';
  const end = /\w$/.test(q) ? '(?!\\w)' : '';
  return source.match(new RegExp(start + pattern + end, 'i'))?.[0] ?? null;
}

/** Why a proposed "Confirmed" claim cannot be trusted, or '' if it passes. */
export function doubt(item, quotes, source) {
  if (!quotes.length) return 'No matching quote was found in the client text.';
  const vague = `${quotes.map((q) => q.text).join(' ')} ${item.value}`.match(VAGUE);
  if (vague) return `"${vague[0]}" is vague. Ask what it means in practice.`;
  const around = quotes.flatMap((q) => clauses(source).filter((c) => c.includes(norm(q.text)) || norm(q.text).includes(c)));
  if (around.some((c) => HEDGE.test(c))) return 'The wording is hedged.';
  if (around.some((c) => NEGATION.test(c))) return 'The wording contains a negation. Check what is excluded.';
  const quoted = numbers(quotes.map((q) => q.text).join(' '));
  if (numbers(`${item.point} ${item.value} ${item.deliverable}`).some((n) => !quoted.includes(n))) return 'It contains a number that is not in the quote.';
  return '';
}

function checkItem(raw, source, label) {
  const quotes = (raw.quotes ?? []).map((q) => findQuote(q, source)).filter(Boolean).map((text) => ({ text, source: label }));
  const item = {
    topic: raw.topic || 'other',
    point: String(raw.point || TOPICS[raw.topic]?.[0] || 'Detail').trim(),
    value: String(raw.value || '').trim(),
    deliverable: String(raw.deliverable || '').trim(),
    question: String(raw.question || TOPICS[raw.topic]?.[1] || '').trim(),
    status: ['Confirmed', 'Unclear', 'Missing'].includes(raw.status) ? raw.status : 'Unclear',
    quotes,
    note: '',
  };
  if (item.status === 'Confirmed') {
    const why = doubt(item, quotes, source);
    if (why) Object.assign(item, { status: 'Unclear', note: why });
  }
  if (item.status === 'Unclear' && !quotes.length) item.status = 'Missing';
  if (item.status === 'Missing') Object.assign(item, { quotes: [], value: '' });
  if (item.status !== 'Confirmed' && !item.question) item.question = `Can you clarify: ${item.point}?`;
  return item;
}

const nextId = (ledger) => `R${String(Math.max(0, ...ledger.map((i) => Number(i.id?.slice(1)) || 0)) + 1).padStart(2, '0')}`;
const push = (ledger, item) => ledger.push({ ...item, id: nextId(ledger) });

/** Adds the questions that must be asked even if the model left them out. */
export function addGaps(ledger, clientText) {
  for (const rule of RULES) {
    const live = clauses(clientText).some((c) => rule.trigger.test(c) && !NEGATION.test(c));
    let item = ledger.find((i) => i.topic === rule.topic);
    if (live && !item) {
      push(ledger, { topic: rule.topic, point: rule.label, value: '', deliverable: '', question: rule.question, status: 'Missing', quotes: [], note: '' });
      item = ledger.at(-1);
    }
    if (item) {
      item.blocks = rule.blocks;
      if (item.question.startsWith('Can you clarify:')) item.question = rule.question;
    }
  }
  for (const match of clientText.matchAll(VAGUE)) {
    const word = match[0];
    const covered = ledger.some((i) => i.status !== 'Confirmed' && i.quotes.some((q) => q.text.toLowerCase().includes(word.toLowerCase())));
    // A word the user has already settled keeps its quote on a Confirmed item.
    const settled = ledger.some((i) => i.status === 'Confirmed' && i.quotes.some((q) => q.text.toLowerCase().includes(word.toLowerCase())));
    if (!covered && !settled) push(ledger, { topic: 'other', point: `Vague term: ${word}`, value: '', deliverable: '', question: `What exactly do you mean by "${word}"?`, status: 'Unclear', quotes: [{ text: word, source: 'Client text' }], note: `"${word}" is vague. Ask what it means in practice.` });
  }
  for (const [topic, [point, question]] of Object.entries(TOPICS)) {
    if (!ledger.some((i) => i.topic === topic)) push(ledger, { topic, point, value: '', deliverable: '', question, status: 'Missing', quotes: [], note: '' });
  }
  return ledger;
}

export function buildLedger(extraction, request) {
  const ledger = [];
  for (const raw of extraction.items) push(ledger, checkItem(raw, request, 'Original request'));
  return addGaps(ledger, request);
}

/** Merge a client reply. A clash with an earlier answer stays Unclear until the user picks one. */
export function mergeReply(ledger, extraction, reply, n, allText) {
  const next = structuredClone(ledger);
  const changes = [];
  const label = `Client reply ${n}`;
  for (const raw of extraction.items) {
    const update = checkItem(raw, reply, label);
    if (!update.quotes.length) continue; // nothing in the reply supports it
    const old = next.find((i) => i.id === raw.id);
    if (!old) {
      push(next, update);
      changes.push({ id: next.at(-1).id, point: update.point, before: 'New', after: update.status });
      continue;
    }
    if (raw.relation === 'repeats') continue;
    const before = old.status;
    const quotes = [...old.quotes, ...update.quotes];
    delete old.cite;
    const hadAnswer = old.value && (old.status === 'Confirmed' || old.conflict);
    if (hadAnswer && raw.relation !== 'adds') {
      const options = old.conflict ?? [{ value: old.value, deliverable: old.deliverable, source: old.quotes.at(-1)?.source ?? 'Edited by you' }];
      Object.assign(old, { status: 'Unclear', quotes, conflict: [...options, { value: update.value, deliverable: update.deliverable, source: label }], note: 'Answers contradict each other. Choose one.', question: `Which is correct for ${old.point.toLowerCase()}?` });
    } else if (hadAnswer) {
      Object.assign(old, {
        status: update.status, quotes, note: update.note,
        value: `${old.value}; ${update.value}`,
        deliverable: [old.deliverable, update.deliverable].filter(Boolean).join('; '),
      });
    } else {
      Object.assign(old, { status: update.status, quotes, value: update.value, deliverable: update.deliverable, note: update.note, question: update.question || old.question });
    }
    changes.push({ id: old.id, point: old.point, before, after: old.status });
  }
  return { ledger: addGaps(next, allText), changes };
}

export function priorityQuestions(ledger) {
  const score = (i) => (i.conflict ? 100 : 0) + (i.blocks ? 50 : 0) + (i.status === 'Unclear' ? 20 : 0) + (TOPICS[i.topic]?.[2] ?? 2);
  return ledger.filter((i) => i.status !== 'Confirmed' && i.question).sort((a, b) => score(b) - score(a));
}

// Never put a client's quote next to wording the user changed.
function evidence(i) {
  if (i.edited) return ' (entered by you)';
  const q = i.quotes.findLast((x) => !i.cite || x.source === i.cite);
  return q ? ` (client wrote: "${q.text}")` : '';
}

export function buildOutputs(ledger, title) {
  const done = ledger.filter((i) => i.status === 'Confirmed');
  const open = ledger.filter((i) => i.status !== 'Confirmed');
  const list = (rows, line) => (rows.length ? rows.map(line).join('\n') : '- None yet');
  const brief = `PROJECT BRIEF: ${title || 'Website request'}

Confirmed requirements
${list(done, (i) => `- ${i.point}: ${i.value}${evidence(i)}`)}

Unclear wording (to be confirmed)
${list(open.filter((i) => i.status === 'Unclear'), (i) => `- ${i.point}${i.quotes.length ? `: ${i.quotes.map((q) => `"${q.text}"`).join(' / ')}` : ''}`)}

Decisions still missing (to be confirmed)
${list(open.filter((i) => i.status === 'Missing'), (i) => `- ${i.point}${i.blocks ? ` (blocks ${i.blocks})` : ''}`)}`;
  const checklist = list(done.filter((i) => i.deliverable), (i) => `[ ] ${i.deliverable}`);
  const questions = list(priorityQuestions(ledger).slice(0, MAX_QUESTIONS), (i, n) => `${n + 1}. ${i.question}`);
  return { brief, checklist, questions };
}
