/**
 * CrosswalkGrid — card grid for CMS-to-process crosswalk.
 * FIX: reads `entry.material_scope` (correct API field), not `entry.scope`.
 */
export default function CrosswalkGrid({ entries }) {
  return (
    <div className="crosswalk-grid">
      {entries.map((entry, i) => {
        const mandatory   = entry.mandatory_process_codes   || [];
        const conditional = entry.conditional_process_codes || [];
        const sopNotes    = entry.sop_notes || [];

        return (
          <div key={i} className="crosswalk-card">
            <div className="crosswalk-card-title">{entry.cms_spec || '—'}</div>
            {/* FIX: was entry.scope — correct field is material_scope */}
            <div className="crosswalk-card-scope">{entry.material_scope || ''}</div>

            {mandatory.length > 0 && (
              <>
                <div className="codes-label">Mandatory</div>
                <div className="code-pills">
                  {mandatory.map((c, j) => (
                    <span key={j} className="code-pill code-pill--mandatory">{c}</span>
                  ))}
                </div>
              </>
            )}

            {conditional.length > 0 && (
              <>
                <div className="codes-label">Conditional</div>
                <div className="code-pills">
                  {conditional.map((c, j) => (
                    <span key={j} className="code-pill code-pill--conditional">{c}</span>
                  ))}
                </div>
              </>
            )}

            {sopNotes.length > 0 && (
              <details className="crosswalk-notes">
                <summary>SOP Notes ({sopNotes.length})</summary>
                <ul>
                  {sopNotes.map((n, j) => <li key={j}>{n}</li>)}
                </ul>
              </details>
            )}
          </div>
        );
      })}
    </div>
  );
}
