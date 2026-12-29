import { useState } from 'react';
import { LIMIT, buildLedger, mergeReply, buildOutputs } from '../lib/core.js';

const EXAMPLE = 'I need a Q commerce website for my medical shop. Single shop only. Customers should get both delivery and pickup. Stock should update automatically based on recorded sales. Maybe online payment later. Budget is around 100.';
const BADGE = { Confirmed: 'bg-emerald-100 text-emerald-800', Unclear: 'bg-amber-100 text-amber-900', Missing: 'bg-rose-100 text-rose-800' };

async function callApi(body) {
  const res = await fetch('/api/extract', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (res.status === 429) throw new Error(data?.error || 'Too many requests. Wait a minute and try again.');
  if (!res.ok || !data) throw new Error(data?.error || 'The server could not be reached. Try again.');
  return data;
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

function CopyButton({ text, label = 'Copy' }) {
  const [state, setState] = useState('');
  return (
    <button className="btn-light" onClick={async () => { setState((await copy(text)) ? 'Copied' : 'Select the text and copy'); setTimeout(() => setState(''), 2000); }}>
      {state || label}
    </button>
  );
}

function Output({ title, value, edited, onChange, onReset }) {
  return (
    <section className="card">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        <div className="flex gap-2">
          {edited && <button className="btn-light" onClick={onReset}>Discard my edits</button>}
          <CopyButton text={value} />
        </div>
      </div>
      <textarea aria-label={title} className="field font-mono" rows={Math.min(18, value.split('\n').length + 2)} value={value} onChange={(e) => onChange(e.target.value)} />
      {edited && <p className="mt-1 text-xs text-amber-800">Showing your edited text. Later ledger changes will not appear here until you discard your edits.</p>}
    </section>
  );
}

function Row({ item, onChange, onRemove }) {
  const setValue = (value) => onChange({
    ...item, value, deliverable: item.deliverable && value, edited: true,
    status: item.status === 'Confirmed' && !value.trim() ? 'Missing' : item.status,
  });
  const setStatus = (status) => {
    const next = { ...item, status, conflict: undefined, note: status === 'Confirmed' ? 'Confirmed by you.' : '' };
    if (status === 'Confirmed') next.deliverable = item.deliverable || (['features', 'other'].includes(item.topic) ? item.value : '');
    onChange(next);
  };
  return (
    <li className="card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500">{item.id}</span>
        <strong className="grow">{item.point}</strong>
        {item.blocks && item.status !== 'Confirmed' && <span className="text-xs text-rose-700">blocks {item.blocks}</span>}
        <select aria-label={`Status of ${item.point}`} className={`rounded-full px-2 py-1 text-xs font-semibold ${BADGE[item.status]}`} value={item.status} onChange={(e) => setStatus(e.target.value)}>
          {Object.keys(BADGE).map((s) => <option key={s} disabled={s === 'Confirmed' && !item.value.trim()}>{s}</option>)}
        </select>
        <button className="text-xs text-slate-500 underline cursor-pointer" onClick={onRemove}>Remove</button>
      </div>
      <input aria-label={`Answer for ${item.point}`} className="field mt-2" placeholder="Not stated. Type an answer, then set the status to Confirmed." value={item.value} onChange={(e) => setValue(e.target.value)} />
      {item.quotes.map((q, i) => (
        <blockquote key={i} className="mt-2 border-l-4 border-indigo-300 pl-3 text-sm text-slate-600">“{q.text}” <span className="text-xs">({q.source})</span></blockquote>
      ))}
      {item.note && <p className="mt-2 text-xs text-amber-800">{item.note}</p>}
      {item.conflict && (
        <div className="mt-2 flex flex-wrap gap-2">
          {item.conflict.map((o, i) => (
            <button key={i} className="btn-light" onClick={() => onChange({ ...item, value: o.value, deliverable: o.deliverable, status: 'Confirmed', conflict: undefined, edited: false, cite: o.source, note: `You chose the answer from: ${o.source}.` })}>
              Use “{o.value}” ({o.source})
            </button>
          ))}
        </div>
      )}
      {item.status !== 'Confirmed' && item.question && <p className="mt-2 text-sm"><b>Ask:</b> {item.question}</p>}
    </li>
  );
}

export default function App() {
  const [request, setRequest] = useState('');
  const [project, setProject] = useState(null); // { title, request, replies, ledger }
  const [reply, setReply] = useState('');
  const [changes, setChanges] = useState(null);
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(task) {
    setBusy(true); setError('');
    try { await task(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  const create = () => run(async () => {
    const data = await callApi({ request });
    setProject({ title: data.title, request, replies: [], ledger: buildLedger(data, request) });
    setEdits({}); setChanges(null); setReply('');
  });

  const check = () => run(async () => {
    const earlier = [project.request, ...project.replies].join('\n');
    const data = await callApi({ request: earlier, reply, ledger: project.ledger });
    const result = mergeReply(project.ledger, data, reply, project.replies.length + 1, `${earlier}\n${reply}`);
    setProject({ ...project, replies: [...project.replies, reply], ledger: result.ledger });
    setChanges(result.changes);
    setReply('');
  });

  const update = (ledger) => setProject((p) => ({ ...p, ledger }));
  const out = project && buildOutputs(project.ledger, project.title);
  const shown = out && { ...out, ...edits };
  const count = (s) => project.ledger.filter((i) => i.status === s).length;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-3xl font-bold text-indigo-800">BriefReady</h1>
        <p className="mt-1 text-slate-600">Paste a vague website request. Get a brief that separates what the client said from what you still need to ask.</p>
      </header>

      <section className="card">
        <label htmlFor="request" className="font-semibold">1. Client request</label>
        <textarea id="request" className="field mt-2" rows={6} maxLength={LIMIT} value={request} onChange={(e) => setRequest(e.target.value)} placeholder="e.g. Build a modern website for my shop, quickly." />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button className="btn" disabled={busy || !request.trim()} onClick={() => { if (!project || confirm('Replace the current brief and your edits?')) create(); }}>{busy ? 'Working…' : 'Create brief'}</button>
          <button className="btn-light" onClick={() => setRequest(EXAMPLE)}>Try an example</button>
          <span className="ml-auto text-xs text-slate-500">{request.length}/{LIMIT}</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">English website requests only. Do not paste personal or client information: the text goes to Google Gemini’s free tier, where it may be used to improve products and read by reviewers.</p>
      </section>

      {error && <p role="alert" className="rounded-lg bg-rose-100 p-3 text-sm text-rose-900">{error}</p>}

      {project && (
        <>
          <fieldset disabled={busy} className="space-y-3">
            <h2 className="text-xl font-bold">2. Review each point</h2>
            <div className="card sticky top-0 z-10 max-h-40 overflow-auto">
              <h3 className="text-xs font-semibold uppercase text-slate-500">Original request</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm">{project.request}</p>
            </div>
            <p className="text-sm text-slate-600">{count('Confirmed')} confirmed · {count('Unclear')} unclear · {count('Missing')} missing. A quote shows the words the client used; check that the meaning matches.</p>
            {['Confirmed', 'Unclear', 'Missing'].map((status) => (
              <details key={status} open>
                <summary className="cursor-pointer font-semibold">{status} ({count(status)})</summary>
                <ul className="mt-2 space-y-2">
                  {project.ledger.filter((i) => i.status === status).map((item) => (
                    <Row key={item.id} item={item}
                      onChange={(next) => update(project.ledger.map((i) => (i.id === item.id ? next : i)))}
                      onRemove={() => update(project.ledger.filter((i) => i.id !== item.id))} />
                  ))}
                </ul>
              </details>
            ))}
          </fieldset>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">3. Edit and copy</h2>
              <CopyButton label="Copy everything" text={`${shown.brief}\n\nDELIVERABLES CHECKLIST\n${shown.checklist}\n\nQUESTIONS FOR THE CLIENT\n${shown.questions}`} />
            </div>
            {[['brief', 'Project brief'], ['checklist', 'Deliverables checklist'], ['questions', 'Top client questions, most important first']].map(([k, title]) => (
              <Output key={k} title={title} value={shown[k]} edited={k in edits}
                onChange={(v) => setEdits({ ...edits, [k]: v })}
                onReset={() => setEdits(({ [k]: _, ...rest }) => rest)} />
            ))}
          </section>

          <section className="card">
            <label htmlFor="reply" className="font-semibold">4. Check the client’s reply (optional)</label>
            <textarea id="reply" className="field mt-2" rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Paste the client’s answers here." />
            <button className="btn mt-2" disabled={busy || !reply.trim()} onClick={check}>{busy ? 'Working…' : 'Check reply'}</button>
            {changes && (
              <ul className="mt-3 space-y-1 text-sm" aria-live="polite">
                {changes.length === 0 && <li>No supported changes found in that reply.</li>}
                {changes.map((c, i) => <li key={i}><b>{c.point}</b>: {c.before} → {c.after}</li>)}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
