/**
 * EvaluatorPanel — Agentic RAG evaluator collapsible panel.
 *
 * Rendered inside CaseStatus when the case is in a VALIDATION_SHOW_STATUS.
 * Drives useEvaluator to sweep all five SOP gate requirements sequentially
 * via the Express SSE agent, which in turn calls Azure Functions Route 7
 * (vector search) then OpenAI (streaming reasoning).
 */
import { useState } from 'react';

const VERDICT_CLASS = {
  pass:   'eval-verdict--pass',
  fail:   'eval-verdict--fail',
  review: 'eval-verdict--review',
};

const VERDICT_LABEL = {
  pass:   'PASS',
  fail:   'FAIL',
  review: 'REVIEW',
};

const STATUS_DOT = {
  idle:      null,
  fetching:  <span className="eval-spinner" aria-hidden="true" />,
  streaming: <span className="eval-spinner" aria-hidden="true" />,
  done:      null,
  error:     null,
};

/* ── Evidence hit list (expandable) ───────────────────────────── */
function HitList({ title, hits = [] }) {
  if (!hits.length) return null;
  return (
    <div className="eval-hit-section">
      <span className="eval-hit-section-title">{title}</span>
      {hits.map((h, i) => (
        <div key={i} className="eval-hit">
          <span className="eval-hit-score">
            {h.chunk_id ?? `hit ${i + 1}`}
            {h.score != null ? <em> · {h.score.toFixed(3)}</em> : null}
          </span>
          <p className="eval-hit-text">{(h.text ?? '').slice(0, 300)}{h.text?.length > 300 ? '…' : ''}</p>
        </div>
      ))}
    </div>
  );
}

/* ── Single result card ────────────────────────────────────────── */
function ResultCard({ entry }) {
  const [showEvidence, setShowEvidence] = useState(false);
  const { label, requirementText, status, streamedText, verdict, confidence, evidence, errorMessage } = entry;

  const verdictClass = verdict ? VERDICT_CLASS[verdict] : '';

  return (
    <div className={`eval-result-card eval-result-card--${status}`}>
      <div className="eval-result-header">
        <div className="eval-result-meta">
          <span className="eval-result-label">{label}</span>
          {STATUS_DOT[status]}
          {verdict && (
            <span className={`eval-verdict-badge ${verdictClass}`}>
              {VERDICT_LABEL[verdict]}
              {confidence != null && (
                <span className="eval-confidence"> {(confidence * 100).toFixed(0)}%</span>
              )}
            </span>
          )}
        </div>
        <p className="eval-requirement-text">{requirementText}</p>
      </div>

      {(streamedText || status === 'streaming' || status === 'done') && (
        <pre className="eval-stream-box">{streamedText || ' '}</pre>
      )}

      {status === 'error' && errorMessage && (
        <p className="eval-error-msg">{errorMessage}</p>
      )}

      {evidence && (evidence.mtr_hits?.length > 0 || evidence.cms_hits?.length > 0) && (
        <details
          className="eval-evidence-details"
          open={showEvidence}
          onToggle={e => setShowEvidence(e.target.open)}
        >
          <summary className="eval-evidence-summary">
            Source Hits ({(evidence.mtr_hits?.length ?? 0) + (evidence.cms_hits?.length ?? 0)})
          </summary>
          <div className="eval-evidence-body">
            <HitList title="MTR Document Hits" hits={evidence.mtr_hits} />
            <HitList title="CMS Rule Hits"      hits={evidence.cms_hits} />
          </div>
        </details>
      )}
    </div>
  );
}

/* ── Main panel ────────────────────────────────────────────────── */
export default function EvaluatorPanel({ caseId, evaluator }) {
  const { results, isRunning, runSweep, runSingle, reset } = evaluator;

  const [collapsed,   setCollapsed]   = useState(true);
  const [manualText,  setManualText]  = useState('');

  const currentGate = isRunning
    ? results.find(r => r.status === 'streaming' || r.status === 'fetching')?.label ?? ''
    : '';

  const hasResults = results.length > 0;

  function handleSweep() {
    reset();
    runSweep(caseId);
  }

  function handleManual() {
    if (!manualText.trim()) return;
    runSingle(caseId, manualText);
    setManualText('');
  }

  return (
    <div className="evaluator-panel card">
      {/* ── Panel header ──────────────────────────────────── */}
      <div className="evaluator-panel-header" onClick={() => setCollapsed(c => !c)}>
        <div className="evaluator-panel-title">
          <span className="evaluator-panel-icon">{collapsed ? '▶' : '▼'}</span>
          <span>AI Gate Evaluator</span>
          <span className="eval-badge-ai">Beta</span>
        </div>
        <p className="evaluator-panel-sub">
          Agentic RAG — vector search (Route 7) + OpenAI reasoning per SOP gate
        </p>
      </div>

      {!collapsed && (
        <div className="evaluator-panel-body">
          {/* ── Sweep controls ─────────────────────────────── */}
          <div className="eval-controls">
            <button
              className="btn btn-primary"
              onClick={handleSweep}
              disabled={isRunning}
            >
              {isRunning ? 'Running…' : hasResults ? 'Re-run Full Sweep' : 'Run Full Gate Sweep'}
            </button>

            {hasResults && !isRunning && (
              <button className="btn btn-secondary" onClick={reset}>
                Clear
              </button>
            )}

            {isRunning && currentGate && (
              <span className="eval-progress-label">
                <span className="eval-spinner" aria-hidden="true" />
                {currentGate}
              </span>
            )}
          </div>

          {/* ── Gate sweep results ────────────────────────── */}
          {results.length > 0 && (
            <div className="eval-results-list">
              {results.map(entry => (
                <ResultCard key={entry.key} entry={entry} />
              ))}
            </div>
          )}

          {/* ── Manual query ──────────────────────────────── */}
          <div className="eval-manual-section">
            <h4 className="eval-manual-title">Manual Requirement Query</h4>
            <textarea
              className="eval-manual-textarea"
              rows={3}
              placeholder="Enter a custom requirement to evaluate against this case's MTR evidence…"
              value={manualText}
              onChange={e => setManualText(e.target.value)}
              disabled={isRunning}
            />
            <button
              className="btn btn-secondary"
              onClick={handleManual}
              disabled={isRunning || !manualText.trim()}
            >
              Evaluate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
