import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Maximize2,
  Minimize2,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import type { InspectorEntry } from '../../shared/types';

interface ApiInspectorProps {
  entries: InspectorEntry[];
  selectedEntryId: string | null;
  onSelectEntry: (id: string) => void;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1 font-mono text-[11px] text-neutral-300 transition hover:border-neutral-500 hover:text-white"
    >
      {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function ApiInspector({
  entries,
  selectedEntryId,
  onSelectEntry,
}: ApiInspectorProps) {
  const [reqHeadersOpen, setReqHeadersOpen] = useState(true);
  const [reqBodyOpen, setReqBodyOpen] = useState(true);
  const [resHeadersOpen, setResHeadersOpen] = useState(true);
  const [resBodyOpen, setResBodyOpen] = useState(true);

  const selectedEntry =
    entries.find((e) => e.id === selectedEntryId) ?? entries[entries.length - 1] ?? null;

  const allExpanded = reqHeadersOpen && reqBodyOpen && resHeadersOpen && resBodyOpen;

  const toggleAll = () => {
    const next = !allExpanded;
    setReqHeadersOpen(next);
    setReqBodyOpen(next);
    setResHeadersOpen(next);
    setResBodyOpen(next);
  };

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">
              API Request &amp; Response Inspector
            </h2>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-medium text-neutral-600">
              {entries.length} {entries.length === 1 ? 'event' : 'events'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Inspect every JSON-RPC call, HTTP request, header, status code, and payload in chronological order.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
        >
          {allExpanded ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              Collapse Payloads
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              Expand Payloads
            </>
          )}
        </button>
      </div>

      {/* Chronological Timeline Selector */}
      {entries.length > 0 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {entries.map((entry, idx) => {
            const active = selectedEntry?.id === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectEntry(entry.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-orange-500 bg-orange-50 text-neutral-950'
                    : 'border-neutral-200 bg-neutral-50/80 text-neutral-700 hover:border-neutral-300 hover:bg-white'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                    active
                      ? 'bg-orange-500 text-white'
                      : entry.response.ok
                        ? 'bg-neutral-900 text-white'
                        : 'bg-red-600 text-white'
                  }`}
                >
                  {idx + 1}
                </span>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <span>
                      Step {entry.stepNumber}: {entry.stepTitle}
                    </span>
                    {!entry.response.ok && (
                      <span className="rounded bg-red-100 px-1 py-0.5 font-mono text-[10px] text-red-700">
                        ERR
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[10px] text-neutral-500">
                    {entry.sender} → {entry.receiver} · {entry.request.method}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!selectedEntry ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 px-6 py-12 text-center">
          <Clock className="h-8 w-8 text-neutral-400" />
          <p className="mt-3 text-sm font-semibold text-neutral-800">
            No requests recorded yet
          </p>
          <p className="mt-1 max-w-md text-xs text-neutral-500">
            Click <strong className="text-orange-600">Connect Wallet</strong> or{' '}
            <strong className="text-orange-600">Start Demo</strong> above to watch live requests and responses appear here step by step.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Context Banner for Selected Entry */}
          <div className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md bg-neutral-950 px-2 py-0.5 font-mono font-semibold text-white">
                Step {selectedEntry.stepNumber}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-neutral-900">
                {selectedEntry.sender}
                <ArrowRight className="h-3.5 w-3.5 text-orange-500" />
                {selectedEntry.receiver}
              </span>
              <span className="text-neutral-400">·</span>
              <span className="text-neutral-600">{selectedEntry.summary}</span>
            </div>
            <div className="flex items-center gap-2">
              {selectedEntry.mode === 'simulated' && (
                <span className="rounded-full border border-orange-300 bg-orange-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-orange-800">
                  Simulated Mode
                </span>
              )}
              <span className="font-mono text-[11px] text-neutral-400">
                {new Date(selectedEntry.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </div>

          {/* Two-Panel Inspector: REQUEST & RESPONSE */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* REQUEST PANEL */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 text-neutral-100">
              <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-orange-500 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-white">
                    REQUEST
                  </span>
                  <span className="rounded bg-neutral-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-orange-300">
                    {selectedEntry.request.method}
                  </span>
                </div>
                <span className="font-mono text-xs text-neutral-400">
                  {selectedEntry.sender} → {selectedEntry.receiver}
                </span>
              </div>

              <div className="border-b border-neutral-800 bg-neutral-900/60 px-4 py-2 font-mono text-xs text-neutral-200">
                {selectedEntry.request.endpoint}
              </div>

              <div className="flex-1 divide-y divide-neutral-800">
                {/* Request Headers */}
                <div className="p-4">
                  <button
                    type="button"
                    onClick={() => setReqHeadersOpen((v) => !v)}
                    className="flex w-full items-center justify-between text-left font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-400 hover:text-white"
                  >
                    <span>Headers ({Object.keys(selectedEntry.request.headers).length})</span>
                    {reqHeadersOpen ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {reqHeadersOpen && (
                    <pre className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-neutral-300">
                      {JSON.stringify(selectedEntry.request.headers, null, 2)}
                    </pre>
                  )}
                </div>

                {/* Request JSON Body */}
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setReqBodyOpen((v) => !v)}
                      className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-400 hover:text-white"
                    >
                      {reqBodyOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      <span>Request Body</span>
                    </button>
                    <CopyButton
                      text={JSON.stringify(selectedEntry.request.body, null, 2)}
                    />
                  </div>
                  {reqBodyOpen && (
                    <pre className="mt-2 max-h-80 overflow-auto font-mono text-xs leading-relaxed text-orange-200">
                      {JSON.stringify(selectedEntry.request.body, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            </div>

            {/* RESPONSE PANEL */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 text-neutral-100">
              <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-neutral-800 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-white">
                    RESPONSE
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      selectedEntry.response.ok
                        ? 'bg-emerald-950 text-emerald-300 ring-1 ring-emerald-700/60'
                        : 'bg-red-950 text-red-300 ring-1 ring-red-700/60'
                    }`}
                  >
                    {selectedEntry.response.ok ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    {selectedEntry.response.status} {selectedEntry.response.statusText}
                  </span>
                </div>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    selectedEntry.response.ok ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {selectedEntry.response.ok ? 'SUCCESS' : 'FAILED'}
                </span>
              </div>

              <div className="border-b border-neutral-800 bg-neutral-900/60 px-4 py-2 font-mono text-xs text-neutral-400">
                {selectedEntry.receiver} → {selectedEntry.sender}
              </div>

              <div className="flex-1 divide-y divide-neutral-800">
                {/* Response Headers */}
                <div className="p-4">
                  <button
                    type="button"
                    onClick={() => setResHeadersOpen((v) => !v)}
                    className="flex w-full items-center justify-between text-left font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-400 hover:text-white"
                  >
                    <span>
                      Response Headers ({Object.keys(selectedEntry.response.headers).length})
                    </span>
                    {resHeadersOpen ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {resHeadersOpen && (
                    <pre className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-neutral-300">
                      {JSON.stringify(selectedEntry.response.headers, null, 2)}
                    </pre>
                  )}
                </div>

                {/* Response JSON Body */}
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setResBodyOpen((v) => !v)}
                      className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-400 hover:text-white"
                    >
                      {resBodyOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      <span>Response Body</span>
                    </button>
                    <CopyButton
                      text={JSON.stringify(selectedEntry.response.body, null, 2)}
                    />
                  </div>
                  {resBodyOpen && (
                    <pre
                      className={`mt-2 max-h-80 overflow-auto font-mono text-xs leading-relaxed ${
                        selectedEntry.response.ok ? 'text-emerald-200' : 'text-red-200'
                      }`}
                    >
                      {JSON.stringify(selectedEntry.response.body, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Why This Step Matters */}
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-700">
            <span className="font-semibold text-neutral-950">Why this matters: </span>
            {selectedEntry.whyItMatters}
          </div>
        </div>
      )}
    </section>
  );
}
