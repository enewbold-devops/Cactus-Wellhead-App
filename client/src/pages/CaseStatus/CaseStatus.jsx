import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getMtrValidation } from '../../api';
import EvaluatorPanel from '../../components/EvaluatorPanel/EvaluatorPanel';
import GateGrid from '../../components/GateGrid/GateGrid';
import Stepper from '../../components/Stepper/Stepper';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { ARTIFACT_LABELS, VALIDATION_SHOW_STATUSES } from '../../constants';
import { useEvaluator } from '../../hooks/useEvaluator';
import { usePolling } from '../../hooks/usePolling';
import { formatDate } from '../../utils/format';

export default function CaseStatus({ onStatusUpdate }) {
  const { caseId: urlCaseId } = useParams();
  const navigate = useNavigate();

  const [inputId,           setInputId]           = useState(urlCaseId || '');
  const [activeCaseId,      setActiveCaseId]       = useState(urlCaseId || null);
  const [record,            setRecord]             = useState(null);
  const [validationDetail,  setValidationDetail]   = useState(null);
  const validationFetched = useRef(false);

  const evaluator = useEvaluator();

  // FIX 2 + 3 — re-sync when React Router changes the URL param
  useEffect(() => {
    if (urlCaseId && urlCaseId !== activeCaseId) {
      validationFetched.current = false;
      setValidationDetail(null);
      setRecord(null);
      setInputId(urlCaseId);
      setActiveCaseId(urlCaseId);
      evaluator.reset();
    }
  }, [urlCaseId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Update URL when user looks up a different case */
  function lookUp(id) {
    const trimmed = id.trim();
    if (!trimmed) return;
    validationFetched.current = false;
    setValidationDetail(null);
    setRecord(null);
    setActiveCaseId(trimmed);
    evaluator.reset();
    navigate(`/status/${trimmed}`, { replace: true });
  }

  /* ── Polling ─────────────────────────────────────────────── */
  usePolling(activeCaseId, (body) => {    // DIAGNOSTIC — remove once gate rendering is confirmed
    console.log('[CaseStatus] poll body:', JSON.stringify(body, null, 2));    setRecord(body);
    if (onStatusUpdate) onStatusUpdate(body.case_id, body.status);

    // Fetch validation report once when entering a terminal show-state
    if (
      VALIDATION_SHOW_STATUSES.has(body.status) &&
      !validationFetched.current
    ) {
      validationFetched.current = true;
      // FIX 1 — api/index.js request() returns { ok, status, body }.
      // Destructure correctly so validationDetail receives the payload.
      getMtrValidation(body.case_id)
        .then(({ ok, body: vBody }) => {
          if (ok) setValidationDetail(vBody);
        })
        .catch(() => { /* non-fatal — validation panel stays hidden */ });
    }
  });

  const showPanel      = !!record;
  const showValidation = record && VALIDATION_SHOW_STATUSES.has(record.status);

  /* ── Derived validation detail values ────────────────── */
  // FIX: API returns `gates` not `gate_results`
  const gates = record?.gates || {};
  const gate1 = gates.gate_1 || {};
  const heatNumber = gate1.heat_number  || '—';
  const poRef      = gate1.po_reference || '—';

  const cmsList     = record?.resolved_cms_set || [];
  // review_flags can be strings OR objects { chunk_index, semantic_class, reason }
  // depending on API version. normalizeFlag handles both shapes.
  const reviewFlags = record?.review_flags || [];
  const normalizeFlag = (f) => {
    if (typeof f === 'string') return f;
    return f.reason || f.semantic_class || `chunk ${f.chunk_index}`;
  };

  /* ── Chunk class counts ──────────────────────────────────── */
  const chunkCounts = (() => {
    if (!validationDetail?.chunk_classifications) return null;
    const counts = {};
    for (const c of validationDetail.chunk_classifications) {
      // c may be a string or an object { chunk_index, semantic_class, reason }
      const cls = (typeof c === 'string' ? c : c?.semantic_class) || 'other';
      counts[cls] = (counts[cls] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  })();

  return (
    <div>
      <div className="view-header">
        <h1>Case Status</h1>
        <p className="view-sub">Enter a Case ID to track MTR processing progress.</p>
      </div>

      {/* ── Lookup bar ──────────────────────────────────────── */}
      <div className="card">
        <div className="case-id-row">
          <input
            type="text"
            className="text-input"
            placeholder="e.g. 3fa85f64-5717-4562-b3fc-2c963f66afa6"
            aria-label="Case ID"
            value={inputId}
            onChange={e => setInputId(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && lookUp(inputId)}
          />
          <button
            className="btn btn-primary"
            onClick={() => lookUp(inputId)}
          >
            Look Up
          </button>
        </div>
      </div>

      {showPanel && (
        <>
          {/* ── Stepper ─────────────────────────────────────── */}
          <Stepper status={record.status} />

          {/* ── Status meta ─────────────────────────────────── */}
          <div className="card">
            <div className="status-meta-grid">
              {[
                ['Case ID',   <code style={{ fontSize: '.78rem' }}>{record.case_id}</code>],
                ['Filename',  record.filename || '—'],
                ['Status',    <StatusBadge statusKey={record.status} />],
                ['Submitted', formatDate(record.submitted_at)],
                ['Completed', formatDate(record.completed_at)],
                ['Chunks',    record.chunk_count != null ? record.chunk_count : '—'],
                ...(record.vectorized_at ? [['Vectorized', formatDate(record.vectorized_at)]] : []),
                ...(record.resolved_cms_set?.length ? [['CMS Specs', record.resolved_cms_set.join(' · ')]] : []),
                ...(record.lancedb_table ? [['Vector Table', <code style={{ fontSize: '.75rem' }}>{record.lancedb_table}</code>]] : []),
                ...(reviewFlags.length ? [['Review Flags', <span className="badge badge--amber">{reviewFlags.length} flag{reviewFlags.length !== 1 ? 's' : ''}</span>]] : []),
              ].map(([label, value], i) => (
                <div key={i} className="meta-item">
                  <span className="meta-label">{label}</span>
                  <span className="meta-value">{value}</span>
                </div>
              ))}
            </div>

            {record.error && (
              <div className="error-block" role="alert">{record.error}</div>
            )}

            {/* Artifacts table */}
            {record.artifacts && !['queued', 'processing', 'failed', 'queue_error'].includes(record.status) && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Processed Artifacts</h3>
                <table className="artifacts-table">
                  <thead><tr><th>Artifact</th><th>Blob Path</th></tr></thead>
                  <tbody>
                    {Object.entries(record.artifacts).map(([key, path]) => (
                      <tr key={key}>
                        <td className="artifact-label">{ARTIFACT_LABELS[key] || key}</td>
                        <td><code style={{ fontSize: '.75rem', wordBreak: 'break-all' }}>{path || '—'}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── Validation panel (only when status ≥ validation_ready) ── */}
          {showValidation && (
            <>
              {/* Gate grid — FIX: passes record.gates (not record.gate_results) */}
              <div className="card">
                <h3>Gate Results</h3>
                <GateGrid gates={gates} />
              </div>

              {/* Validation detail */}
              <div className="card">
                <h3>Validation Detail</h3>
                <div className="validation-detail-grid">
                  <div className="vd-item vd-item--wide">
                    <span className="meta-label">Resolved CMS Set</span>
                    <div className="cms-chips">
                      {cmsList.length
                        ? cmsList.map(c => <span key={c} className="cms-chip">{c}</span>)
                        : <span style={{ color: 'var(--gray-400)', fontSize: '.82rem' }}>None resolved</span>
                      }
                    </div>
                  </div>
                  <div className="vd-item">
                    <span className="meta-label">Heat Number</span>
                    <span className="meta-value mono">{heatNumber}</span>
                  </div>
                  <div className="vd-item">
                    {/* FIX: was gate1.po_number — correct field is po_reference */}
                    <span className="meta-label">PO Reference</span>
                    <span className="meta-value mono">{poRef}</span>
                  </div>
                  <div className="vd-item vd-item--wide">
                    <span className="meta-label">Review Flags</span>
                    <div style={{ marginTop: '.25rem' }}>
                      {reviewFlags.length
                        ? reviewFlags.map((f, i) => (
                            <span key={i} className="risk-pill risk-pill--manual">{normalizeFlag(f)}</span>
                          ))
                        : <span style={{ fontSize: '.82rem', color: 'var(--gray-500)' }}>None</span>
                      }
                    </div>
                  </div>
                </div>
              </div>

              {/* Chunk classifications (from validation.json fetch) */}
              {chunkCounts && chunkCounts.length > 0 && (
                <div className="card">
                  <h3>Chunk Classifications</h3>
                  <div className="chunk-class-grid">
                    {chunkCounts.map(([cls, n]) => (
                      <span key={cls} className="chunk-class-pill">
                        {cls}<span className="cc-count">{n}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Evaluator panel — agentic RAG via Route 7 + OpenAI */}
              <EvaluatorPanel caseId={activeCaseId} evaluator={evaluator} />
            </>
          )}

          {/* ── Polling indicator ────────────────────────────── */}
          {!VALIDATION_SHOW_STATUSES.has(record?.status) &&
           !['failed', 'vectorize_failed', 'queue_error'].includes(record?.status) && (
            <div className="poll-indicator">
              <span className="spinner" aria-hidden="true" />
              Polling for updates…
            </div>
          )}
        </>
      )}
    </div>
  );
}
