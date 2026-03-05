import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMtrStatus } from '../../api';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { TERMINAL_STATUSES } from '../../constants';
import { formatDate } from '../../utils/format';

export default function History({ history }) {
  const navigate = useNavigate();
  const { entries, updateStatus, clear } = history;

  /* ── Refresh non-terminal statuses on mount ───────────────── */
  useEffect(() => {
    const nonTerminal = entries.filter(e => !TERMINAL_STATUSES.has(e.last_status));
    if (nonTerminal.length === 0) return;

    // Throttle: refresh in batches of 5 to avoid hammering the function app
    const BATCH = 5;
    async function refreshBatch(batch) {
      await Promise.allSettled(
        batch.map(async e => {
          try {
            const { ok, body } = await getMtrStatus(e.case_id);
            if (ok) updateStatus(e.case_id, body.status);
          } catch { /* silent */ }
        })
      );
    }

    (async () => {
      for (let i = 0; i < nonTerminal.length; i += BATCH) {
        await refreshBatch(nonTerminal.slice(i, i + BATCH));
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);   // intentionally run once on mount

  return (
    <div>
      <div className="view-header">
        <h1>Case History</h1>
        <p className="view-sub">Sessions are stored locally in your browser.</p>
      </div>

      <div className="card">
        <div className="history-toolbar">
          <span className="record-count">
            {entries.length
              ? `${entries.length} case${entries.length !== 1 ? 's' : ''}`
              : '0 cases'}
          </span>
          <button
            className="btn btn-danger-outline"
            onClick={() => { clear(); }}
          >
            Clear History
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Case ID</th>
                <th>Filename</th>
                <th>Submitted</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="table-empty">No cases submitted this session.</td>
                </tr>
              ) : (
                entries.map(e => (
                  <tr key={e.case_id}>
                    <td>
                      <code style={{ fontSize: '.78rem' }}>{e.case_id}</code>
                    </td>
                    <td>{e.filename || '—'}</td>
                    <td>{formatDate(e.submitted_at)}</td>
                    <td><StatusBadge statusKey={e.last_status} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => navigate(`/status/${e.case_id}`)}
                      >
                        Check Status
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
