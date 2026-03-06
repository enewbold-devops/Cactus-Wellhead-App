/**
 * GateGrid — renders the 5-gate pass/fail grid.
 * Receives the `gate_results` object from the API (keyed gate_0–gate_4).
 * Each gate object uses { result: "pass"|"fail"|"pending"|"open" }.
 */
const GATE_META = {
  gate_0: { label: 'Gate 0', sub: 'Completeness' },
  gate_1: { label: 'Gate 1', sub: 'Traceability' },
  gate_2: { label: 'Gate 2', sub: 'Technical CTQ' },
  gate_3: { label: 'Gate 3', sub: 'Provider Match' },
  gate_4: { label: 'Gate 4', sub: 'Record Lock' },
};

const ICONS   = { pass: '✓', fail: '✕', pending: '⏳', open: '○' };
const CLASSES  = { pass: 'badge--emerald', fail: 'badge--red', pending: 'badge--amber', open: 'badge--gray' };
const LABELS  = { pass: 'Pass', fail: 'Fail', pending: 'Pending', open: 'Open' };

export default function GateGrid({ gates = {} }) {
  return (
    <div className="gate-grid">
      {Object.entries(GATE_META).map(([key, meta]) => {
        const gate    = gates[key] || { result: 'open' };
        const result  = gate.result || 'open';
        const missing = gate.missing_fields || [];

        return (
          <div key={key} className={`gate-item gate-item--${result}`}>
            <div className="gate-header">
              <span className="gate-icon">{ICONS[result] || '○'}</span>
              <div className="gate-labels">
                <span className="gate-label">{meta.label}</span>
                <span className="gate-sublabel">{meta.sub}</span>
              </div>
            </div>
            <span className={`badge ${CLASSES[result] || 'badge--gray'}`}>
              {LABELS[result] || result}
            </span>
            {missing.length > 0 && (
              <div className="gate-missing">
                Missing: {missing.map((f, i) => (
                  <code key={i}>{f}</code>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
