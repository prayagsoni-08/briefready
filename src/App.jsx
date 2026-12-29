import { useEffect, useRef, useState } from 'react';
import { LIMIT, buildLedger, mergeReply, buildOutputs } from '../lib/core.js';

const EXAMPLE = 'I need a Q commerce website for my medical shop. Single shop only. Customers should get both delivery and pickup. Stock should update automatically based on recorded sales. Maybe online payment later. Budget is around 100.';

const STATUS_META = {
  Confirmed: {
    chip: 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
    select: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    badge: 'bg-emerald-100 text-emerald-900',
    accent: 'border-l-emerald-500',
    empty: 'No confirmed requirements yet. Add an answer below and set its status to Confirmed.',
  },
  Unclear: {
    chip: 'border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100',
    select: 'border-amber-300 bg-amber-50 text-amber-950',
    badge: 'bg-amber-100 text-amber-950',
    accent: 'border-l-amber-500',
    empty: 'No unclear wording left to clarify.',
  },
  Missing: {
    chip: 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100',
    select: 'border-rose-300 bg-rose-50 text-rose-900',
    badge: 'bg-rose-100 text-rose-900',
    accent: 'border-l-rose-500',
    empty: 'No missing decisions remaining.',
  },
};

const STEPS = [
  { id: 'step-request', label: 'Request' },
  { id: 'step-review', label: 'Review' },
  { id: 'step-copy', label: 'Copy' },
  { id: 'step-reply', label: 'Client reply' },
];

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

function BriefReadyWordmark() {
  return (
    <h1 className="inline-flex items-start select-none">
      <span className="text-[1.45rem] leading-none font-bold tracking-[-0.03em] text-[#1E1B4B]">
        BriefReady
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 22"
        fill="none"
        className="-mt-1.5 ml-0.5 h-5 w-5 shrink-0"
      >
        <path
          d="M9.5 3.5C9.9 7.8 11.7 9.6 16 10C11.7 10.4 9.9 12.2 9.5 16.5C9.1 12.2 7.3 10.4 3 10C7.3 9.6 9.1 7.8 9.5 3.5Z"
          fill="#4C1D95"
        />
        <path
          d="M18.2 1C18.45 3.1 19.3 3.95 21.4 4.2C19.3 4.45 18.45 5.3 18.2 7.4C17.95 5.3 17.1 4.45 15 4.2C17.1 3.95 17.95 3.1 18.2 1Z"
          fill="#6D28D9"
        />
      </svg>
    </h1>
  );
}

function StatusIcon({ status, className = 'h-4 w-4 shrink-0' }) {
  if (status === 'Confirmed') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className={className}>
        <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
      </svg>
    );
  }
  if (status === 'Unclear') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className={className}>
        <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className={className}>
      <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
    </svg>
  );
}

function Spinner({ className = 'h-4 w-4 animate-spin' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path fill="currentColor" d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4Z" className="opacity-85" />
    </svg>
  );
}

function CopyButton({ text, label = 'Copy', emphasis = 'light' }) {
  const [state, setState] = useState('');
  const isCopied = state === 'Copied';
  const isFailed = state && !isCopied;

  const baseClass = emphasis === 'secondary' ? 'btn-secondary' : 'btn-light';
  const stateClass = isCopied
    ? '!border-emerald-300 !bg-emerald-50 !text-emerald-900'
    : isFailed
      ? '!border-amber-300 !bg-amber-50 !text-amber-950'
      : '';

  return (
    <button
      type="button"
      className={`${baseClass} ${stateClass}`}
      onClick={async () => {
        setState((await copy(text)) ? 'Copied' : 'Select the text and copy');
        setTimeout(() => setState(''), 2000);
      }}
    >
      {isCopied ? (
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0">
          <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
        </svg>
      ) : (
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4 shrink-0">
          <rect x="7" y="7" width="9" height="9" rx="1.5" />
          <path d="M4.5 13H4a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 4 3h7a1.5 1.5 0 0 1 1.5 1.5v.5" />
        </svg>
      )}
      <span aria-live="polite">{state || label}</span>
    </button>
  );
}

function StepBar({ project, hasEdits, hasReplies }) {
  const activeIndex = !project ? 0 : hasReplies ? 3 : hasEdits ? 2 : 1;

  return (
    <nav aria-label="Workflow steps" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs sm:px-4">
      <ol className="grid grid-cols-4 gap-1.5 sm:gap-3">
        {STEPS.map((step, index) => {
          const isComplete = (index === 0 && Boolean(project)) || (index === 3 && hasReplies);
          const isActive = index === activeIndex;
          const isReachable = index === 0 || Boolean(project);

          const circleClass = isComplete
            ? 'bg-violet-900 text-white border-violet-900'
            : isActive
              ? 'bg-violet-50 text-violet-900 border-violet-900 ring-2 ring-violet-100'
              : 'bg-slate-50 text-slate-500 border-slate-300';

          const labelClass = isActive || isComplete ? 'text-slate-900 font-semibold' : 'text-slate-500 font-medium';

          const content = (
            <div className="flex min-h-11 flex-col items-center justify-center gap-1 text-center sm:flex-row sm:justify-start sm:gap-2.5 sm:text-left">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums ${circleClass}`}>
                {isComplete ? (
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5">
                    <path fillRule="evenodd" d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z" clipRule="evenodd" />
                  </svg>
                ) : (
                  index + 1
                )}
              </span>
              <span className={`text-xs leading-tight sm:text-sm ${labelClass}`}>{step.label}</span>
            </div>
          );

          return (
            <li key={step.id} className="min-w-0">
              {isReachable ? (
                <a
                  href={`#${step.id}`}
                  aria-current={isActive ? 'step' : undefined}
                  className="block rounded-lg px-1 py-0.5 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-900 sm:px-2"
                >
                  {content}
                </a>
              ) : (
                <div className="px-1 py-0.5 opacity-70 sm:px-2" aria-disabled="true">
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Output({ title, value, edited, onChange, onReset }) {
  return (
    <section className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          {edited && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-950">
              Edited
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {edited && (
            <button type="button" className="btn-light" onClick={onReset}>
              Discard my edits
            </button>
          )}
          <CopyButton text={value} />
        </div>
      </div>
      <textarea
        aria-label={title}
        className="field"
        rows={Math.min(18, value.split('\n').length + 2)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {edited && (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          Showing your edited text. Later ledger changes will not appear here until you discard your edits.
        </p>
      )}
    </section>
  );
}

function Row({ item, onChange, onRemove }) {
  const meta = STATUS_META[item.status] || STATUS_META.Missing;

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
    <li className={`rounded-xl border border-slate-200 border-l-4 ${meta.accent} bg-white p-4 shadow-xs`}>
      {/* 1. Point & 2. Status */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
              {item.id}
            </span>
            <h4 className="break-words text-base font-semibold text-slate-900">{item.point}</h4>
          </div>
          {item.blocks && item.status !== 'Confirmed' && (
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5 shrink-0">
                <path fillRule="evenodd" d="M8 1a3.5 3.5 0 0 0-3.5 3.5V7A1.5 1.5 0 0 0 3 8.5v5A1.5 1.5 0 0 0 4.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 11.5 7V4.5A3.5 3.5 0 0 0 8 1Zm2 6V4.5a2 2 0 1 0-4 0V7h4Z" clipRule="evenodd" />
              </svg>
              <span>Blocks {item.blocks}</span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <select
            aria-label={`Status of ${item.point}`}
            className={`min-h-11 cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-900 sm:min-h-9 sm:text-xs ${meta.select}`}
            value={item.status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {Object.keys(STATUS_META).map((s) => (
              <option key={s} value={s} disabled={s === 'Confirmed' && !item.value.trim()}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={`Remove ${item.point}`}
            className="btn-ghost text-slate-500 hover:bg-rose-50 hover:text-rose-700"
            onClick={onRemove}
          >
            Remove
          </button>
        </div>
      </div>

      {/* 3. Answer */}
      <div className="mt-3">
        <label htmlFor={`answer-${item.id}`} className="mb-1 block text-xs font-medium text-slate-600">
          Confirmed or working answer
        </label>
        <input
          id={`answer-${item.id}`}
          aria-label={`Answer for ${item.point}`}
          className="field min-h-11"
          placeholder="Not stated. Type an answer, then set the status to Confirmed."
          value={item.value}
          onChange={(e) => setValue(e.target.value)}
        />
      </div>

      {/* 4. Client quote(s), notes & conflicts */}
      {item.quotes.length > 0 && (
        <div className="mt-3 space-y-2">
          {item.quotes.map((q, i) => (
            <blockquote
              key={i}
              className="rounded-r-lg border-l-3 border-violet-400 bg-slate-50 px-3 py-2 text-sm text-slate-700"
            >
              <span className="break-words">“{q.text}”</span>{' '}
              <span className="inline-block text-xs font-medium text-slate-500">({q.source})</span>
            </blockquote>
          ))}
        </div>
      )}

      {item.note && (
        <p className="mt-2.5 text-xs font-medium text-amber-900">{item.note}</p>
      )}

      {item.conflict && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-semibold text-amber-950">Choose which client answer to keep:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.conflict.map((o, i) => (
              <button
                key={i}
                type="button"
                className="btn-light text-left text-xs"
                onClick={() => onChange({
                  ...item,
                  value: o.value,
                  deliverable: o.deliverable,
                  status: 'Confirmed',
                  conflict: undefined,
                  edited: false,
                  cite: o.source,
                  note: `You chose the answer from: ${o.source}.`,
                })}
              >
                Use “{o.value}” ({o.source})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5. Question to ask */}
      {item.status !== 'Confirmed' && item.question && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-violet-50/80 px-3 py-2.5 text-sm text-slate-800">
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0 text-violet-900">
            <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 0 1-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7ZM7 9H5v2h2V9Zm8 0h-2v2h2V9ZM9 9h2v2H9V9Z" clipRule="evenodd" />
          </svg>
          <p className="min-w-0 break-words">
            <span className="font-semibold text-violet-950">Ask:</span> {item.question}
          </p>
        </div>
      )}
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

  const reviewRef = useRef(null);
  const scrollPendingRef = useRef(false);

  useEffect(() => {
    if (project && scrollPendingRef.current) {
      scrollPendingRef.current = false;
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      reviewRef.current?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
      reviewRef.current?.focus({ preventScroll: true });
    }
  }, [project]);

  async function run(task) {
    setBusy(true); setError('');
    try { await task(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  const create = () => run(async () => {
    const data = await callApi({ request });
    scrollPendingRef.current = true;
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
  const nearLimit = request.length > LIMIT * 0.9;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#step-request"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-violet-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-1.5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
          <BriefReadyWordmark />
          <p className="text-sm text-slate-600">
            Turn a vague website request into a clear brief, deliverables list, and client questions.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <StepBar
          project={project}
          hasEdits={Object.keys(edits).length > 0}
          hasReplies={Boolean(project?.replies.length)}
        />

        {/* Step 1: Request */}
        <section id="step-request" className="card scroll-mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">1. Client request</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Paste the message, email, or notes from your client.
              </p>
            </div>
            <span className={`text-xs font-medium tabular-nums ${nearLimit ? 'text-amber-800' : 'text-slate-500'}`}>
              {request.length.toLocaleString()} / {LIMIT.toLocaleString()}
            </span>
          </div>

          <label htmlFor="request" className="sr-only">
            1. Client request
          </label>
          <textarea
            id="request"
            className="field mt-3"
            rows={5}
            maxLength={LIMIT}
            disabled={busy}
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            placeholder="e.g. Build a modern website for my shop, quickly."
          />

          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                className="btn-primary w-full sm:w-auto"
                disabled={busy || !request.trim()}
                onClick={() => {
                  if (!project || confirm('Replace the current brief and your edits?')) create();
                }}
              >
                {busy ? (
                  <>
                    <Spinner />
                    <span>Working…</span>
                  </>
                ) : (
                  <>
                    <span>Create brief</span>
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                      <path fillRule="evenodd" d="M3 10a.75.75 0 0 1 .75-.75h10.638L10.23 5.29a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.158-3.96H3.75A.75.75 0 0 1 3 10Z" clipRule="evenodd" />
                    </svg>
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn-light w-full sm:w-auto"
                disabled={busy}
                onClick={() => setRequest(EXAMPLE)}
              >
                Try an example
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500">
              <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clipRule="evenodd" />
            </svg>
            <p>
              English website requests only. Do not paste personal or client information: the text goes to Google Gemini’s free tier, where it may be used to improve products and read by reviewers.
            </p>
          </div>
        </section>

        {/* Error state */}
        {error && (
          <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <div className="flex items-start gap-2.5">
              <StatusIcon status="Missing" className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <p className="font-medium">{error}</p>
            </div>
            <button
              type="button"
              aria-label="Dismiss error"
              className="btn-ghost -my-1.5 shrink-0 text-rose-800 hover:bg-rose-100 hover:text-rose-950"
              onClick={() => setError('')}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Loading state (initial creation) */}
        {busy && !project && (
          <section role="status" aria-live="polite" className="card space-y-4">
            <div className="flex items-center gap-3 text-violet-900">
              <Spinner className="h-5 w-5 animate-spin" />
              <p className="text-sm font-semibold">Reading the request, verifying client quotes, and drafting your brief…</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
            </div>
            <div className="space-y-2.5">
              <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
            </div>
          </section>
        )}

        {/* Empty state */}
        {!project && !busy && (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center sm:p-8">
            <h2 className="text-base font-semibold text-slate-900">What you’ll get after clicking “Create brief”</h2>
            <p className="mx-auto mt-1 max-w-xl text-sm text-slate-600">
              BriefReady checks every extracted requirement against the exact words in the request so you can quote with confidence.
            </p>
            <div className="mt-5 grid gap-3 text-left sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-2 text-emerald-800">
                  <StatusIcon status="Confirmed" />
                  <span className="text-sm font-semibold">Confirmed vs. open</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Requirements separated into Confirmed, Unclear, and Missing with original client quotes.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-2 text-violet-900">
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0">
                    <path fillRule="evenodd" d="M6 4.75A.75.75 0 0 1 6.75 4h10.5a.75.75 0 0 1 0 1.5H6.75A.75.75 0 0 1 6 4.75ZM6 10a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H6.75A.75.75 0 0 1 6 10Zm0 5.25a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H6.75a.75.75 0 0 1-.75-.75ZM1.99 4.75a1 1 0 0 1 1-1H3a1 1 0 0 1 1 1v.01a1 1 0 0 1-1 1h-.01a1 1 0 0 1-1-1v-.01ZM1.99 15.25a1 1 0 0 1 1-1H3a1 1 0 0 1 1 1v.01a1 1 0 0 1-1 1h-.01a1 1 0 0 1-1-1v-.01ZM1.99 10a1 1 0 0 1 1-1H3a1 1 0 0 1 1 1v.01a1 1 0 0 1-1 1h-.01a1 1 0 0 1-1-1V10Z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-semibold">Editable brief & checklist</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Ready-to-send project brief, deliverables checklist, and priority client questions.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-2 text-amber-900">
                  <StatusIcon status="Unclear" />
                  <span className="text-sm font-semibold">Client reply check</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Paste follow-up answers later to update the same brief and spot contradictions.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Active project workspace */}
        {project && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Main workflow column */}
            <div className="min-w-0 space-y-8 lg:col-span-8">
              {/* Step 2: Review */}
              <section
                id="step-review"
                ref={reviewRef}
                tabIndex={-1}
                className="scroll-mt-6 space-y-4 focus:outline-none"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">2. Review each point</h2>
                    {project.title && (
                      <p className="mt-0.5 text-sm font-medium text-violet-900">{project.title}</p>
                    )}
                  </div>
                  {busy && (
                    <span role="status" aria-live="polite" className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-900">
                      <Spinner className="h-3.5 w-3.5 animate-spin" />
                      <span>Updating…</span>
                    </span>
                  )}
                </div>

                {/* Mobile/tablet compact collapsible original request */}
                <details className="sticky top-2 z-20 rounded-xl border border-violet-200 bg-white/95 shadow-sm backdrop-blur-xs lg:hidden">
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-sm font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-900">
                    <span className="flex items-center gap-2">
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0 text-violet-900">
                        <path fillRule="evenodd" d="M4.5 2A1.5 1.5 0 0 0 3 3.5v13A1.5 1.5 0 0 0 4.5 18h11a1.5 1.5 0 0 0 1.5-1.5V7.621a1.5 1.5 0 0 0-.44-1.06l-4.12-4.122A1.5 1.5 0 0 0 11.378 2H4.5Z" clipRule="evenodd" />
                      </svg>
                      <span>Original request</span>
                    </span>
                    <span className="text-xs font-medium text-violet-900">Tap to view / hide</span>
                  </summary>
                  <div className="max-h-44 overflow-y-auto border-t border-slate-200 px-3.5 py-3">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{project.request}</p>
                    {project.replies.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-slate-200 pt-2.5">
                        {project.replies.map((r, idx) => (
                          <div key={idx}>
                            <p className="text-xs font-semibold text-slate-500">Client reply {idx + 1}</p>
                            <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700">{r}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </details>

                {/* Summary chips */}
                <div className="flex flex-wrap gap-2" aria-label="Requirement status summary">
                  {['Confirmed', 'Unclear', 'Missing'].map((status) => (
                    <a
                      key={status}
                      href={`#group-${status}`}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-900 sm:min-h-9 ${STATUS_META[status].chip}`}
                    >
                      <StatusIcon status={status} />
                      <span>{status}</span>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-bold tabular-nums">
                        {count(status)}
                      </span>
                    </a>
                  ))}
                </div>

                <p className="text-sm text-slate-600">
                  A quote shows the words the client used; check that the meaning matches.
                </p>

                <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
                  <legend className="sr-only">Requirement review items</legend>
                  {['Confirmed', 'Unclear', 'Missing'].map((status) => {
                    const items = project.ledger.filter((i) => i.status === status);
                    return (
                      <details
                        id={`group-${status}`}
                        key={status}
                        open
                        className="group scroll-mt-20 rounded-xl border border-slate-200 bg-slate-100/60"
                      >
                        <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-xl px-4 py-3 font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-900">
                          <span className="flex items-center gap-2.5">
                            <StatusIcon
                              status={status}
                              className={
                                status === 'Confirmed'
                                  ? 'h-5 w-5 text-emerald-600'
                                  : status === 'Unclear'
                                    ? 'h-5 w-5 text-amber-600'
                                    : 'h-5 w-5 text-rose-600'
                              }
                            />
                            <span>{status}</span>
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${STATUS_META[status].badge}`}>
                              {items.length}
                            </span>
                          </span>
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                          >
                            <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
                          </svg>
                        </summary>

                        <div className="px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
                          {items.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-500">
                              {STATUS_META[status].empty}
                            </p>
                          ) : (
                            <ul className="space-y-3">
                              {items.map((item) => (
                                <Row
                                  key={item.id}
                                  item={item}
                                  onChange={(next) => update(project.ledger.map((i) => (i.id === item.id ? next : i)))}
                                  onRemove={() => update(project.ledger.filter((i) => i.id !== item.id))}
                                />
                              ))}
                            </ul>
                          )}
                        </div>
                      </details>
                    );
                  })}
                </fieldset>
              </section>

              {/* Step 3: Edit and copy */}
              <section id="step-copy" className="scroll-mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">3. Edit and copy</h2>
                    <p className="mt-0.5 text-sm text-slate-600">
                      Fine-tune the text below, then copy individual sections or the full package.
                    </p>
                  </div>
                  <CopyButton
                    emphasis="secondary"
                    label="Copy everything"
                    text={`${shown.brief}\n\nDELIVERABLES CHECKLIST\n${shown.checklist}\n\nQUESTIONS FOR THE CLIENT\n${shown.questions}`}
                  />
                </div>

                {[
                  ['brief', 'Project brief'],
                  ['checklist', 'Deliverables checklist'],
                  ['questions', 'Top client questions, most important first'],
                ].map(([k, title]) => (
                  <Output
                    key={k}
                    title={title}
                    value={shown[k]}
                    edited={k in edits}
                    onChange={(v) => setEdits({ ...edits, [k]: v })}
                    onReset={() => setEdits(({ [k]: _, ...rest }) => rest)}
                  />
                ))}
              </section>

              {/* Step 4: Client reply */}
              <section id="step-reply" className="card scroll-mt-6">
                <h2 className="text-lg font-bold text-slate-900">4. Check the client’s reply (optional)</h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  When your client answers your questions, paste their reply to update the requirements above and flag any contradictions.
                </p>

                <label htmlFor="reply" className="sr-only">
                  4. Check the client’s reply (optional)
                </label>
                <textarea
                  id="reply"
                  className="field mt-3"
                  rows={4}
                  disabled={busy}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Paste the client’s answers here."
                />

                <div className="mt-3">
                  <button
                    type="button"
                    className="btn-secondary w-full sm:w-auto"
                    disabled={busy || !reply.trim()}
                    onClick={check}
                  >
                    {busy ? (
                      <>
                        <Spinner />
                        <span>Working…</span>
                      </>
                    ) : (
                      <span>Check reply</span>
                    )}
                  </button>
                </div>

                {changes && (
                  <div
                    aria-live="polite"
                    className={`mt-4 rounded-xl border p-4 text-sm ${
                      changes.length === 0
                        ? 'border-slate-200 bg-slate-50 text-slate-700'
                        : 'border-emerald-200 bg-emerald-50/70 text-slate-900'
                    }`}
                  >
                    <p className="font-semibold">
                      {changes.length === 0
                        ? 'Reply checked'
                        : `${changes.length} ${changes.length === 1 ? 'requirement' : 'requirements'} updated`}
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {changes.length === 0 && <li>No supported changes found in that reply.</li>}
                      {changes.map((c, i) => (
                        <li key={i} className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900">{c.point}:</span>
                          <span className="rounded bg-white px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                            {c.before}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">→</span>
                          <span className="rounded bg-white px-2 py-0.5 text-xs font-semibold text-violet-900 ring-1 ring-violet-200">
                            {c.after}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>

            {/* Desktop sticky original request side panel */}
            <aside aria-label="Original client request" className="hidden lg:sticky lg:top-6 lg:col-span-4 lg:block">
              <div className="card flex max-h-[calc(100vh-3rem)] flex-col">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Original request
                  </h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    Reference
                  </span>
                </div>
                <div className="mt-3 flex-1 space-y-4 overflow-y-auto pr-1">
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                    {project.request}
                  </p>
                  {project.replies.length > 0 && (
                    <div className="space-y-3 border-t border-slate-200 pt-3">
                      <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                        Client replies
                      </h4>
                      {project.replies.map((r, idx) => (
                        <div key={idx} className="rounded-lg bg-slate-50 p-3">
                          <p className="text-xs font-semibold text-slate-500">Reply {idx + 1}</p>
                          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{r}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}