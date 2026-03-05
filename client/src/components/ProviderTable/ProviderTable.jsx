import { useState } from 'react';
import StatusBadge from '../StatusBadge/StatusBadge';

export default function ProviderTable({ providers }) {
  const [codeFilter,   setCodeFilter]   = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const filtered = providers.filter(p => {
    const matchCode   = !codeFilter   || (p.process_code || '').toLowerCase().includes(codeFilter.toLowerCase());
    const matchStatus = !statusFilter || p.approval_status === statusFilter;
    return matchCode && matchStatus;
  });

  return (
    <>
      <div className="table-controls">
        <input
          type="text"
          className="text-input text-input--sm"
          placeholder="Filter by process code…"
          aria-label="Filter by process code"
          value={codeFilter}
          onChange={e => setCodeFilter(e.target.value)}
        />
        <select
          className="select-input"
          aria-label="Filter by approval status"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
        <span className="record-count">
          {filtered.length.toLocaleString()} of {providers.length.toLocaleString()} records
        </span>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Supplier</th>
              <th>City</th>
              <th>State</th>
              <th>Process Code</th>
              <th>Category</th>
              <th>Status</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={7} className="table-empty">No providers match the current filter.</td></tr>
            ) : (
              filtered.map((p, i) => {
                const notes    = p.notes || '';
                const isManual = notes.includes('MANUAL REVIEW');
                const isSingle = notes.includes('SINGLE SOURCE');
                const rowCls   = isManual ? 'row--manual' : isSingle ? 'row--single' : '';
                const statusCls = p.approval_status === 'Active' ? 'badge--active' : 'badge--inactive';

                return (
                  <tr key={i} className={rowCls}>
                    <td>{p.supplier_name || '—'}</td>
                    <td>{p.site_city    || '—'}</td>
                    <td>{p.site_state   || '—'}</td>
                    <td><code style={{ fontSize: '.8rem' }}>{p.process_code || '—'}</code></td>
                    <td>{p.process_category || '—'}</td>
                    <td><span className={`badge ${statusCls}`}>{p.approval_status || '—'}</span></td>
                    <td>
                      {isManual && <span className="risk-pill risk-pill--manual">Manual Review</span>}
                      {isSingle && <span className="risk-pill risk-pill--single">Single Source</span>}
                      {!isManual && !isSingle && notes && (
                        <span style={{ fontSize: '.78rem', color: 'var(--gray-500)' }}>{notes}</span>
                      )}
                      {!isManual && !isSingle && !notes && '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
