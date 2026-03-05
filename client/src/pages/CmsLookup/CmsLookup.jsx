import { useEffect, useState } from 'react';
import { getCrosswalk, getProviders } from '../../api';
import CrosswalkGrid from '../../components/CrosswalkGrid/CrosswalkGrid';
import ProviderTable from '../../components/ProviderTable/ProviderTable';

export default function CmsLookup() {
  const [subTab,        setSubTab]        = useState('providers');
  const [providers,     setProviders]     = useState(null);
  const [crosswalk,     setCrosswalk]     = useState(null);
  const [providersErr,  setProvidersErr]  = useState('');
  const [crosswalkErr,  setCrosswalkErr]  = useState('');
  const [loadedProv,    setLoadedProv]    = useState(false);
  const [loadedCross,   setLoadedCross]   = useState(false);

  /* ── Load providers on first mount ───────────────────────── */
  useEffect(() => {
    if (loadedProv) return;
    setLoadedProv(true);
    getProviders()
      .then(({ ok, body }) => {
        if (!ok) throw new Error(body?.error || 'Load failed');
        setProviders(body);
      })
      .catch(err => setProvidersErr(err.message));
  }, []);

  /* ── Load crosswalk lazily when tab is first opened ─────── */
  useEffect(() => {
    if (subTab !== 'crosswalk' || loadedCross) return;
    setLoadedCross(true);
    getCrosswalk()
      .then(({ ok, body }) => {
        if (!ok) throw new Error(body?.error || 'Load failed');
        setCrosswalk(body);
      })
      .catch(err => setCrosswalkErr(err.message));
  }, [subTab, loadedCross]);

  return (
    <div>
      <div className="view-header">
        <h1>CMS Lookup</h1>
        <p className="view-sub">Browse the approved supplier list and CMS-to-process-code crosswalk.</p>
      </div>

      <div className="sub-tabs" role="tablist">
        {['providers', 'crosswalk'].map(tab => (
          <button
            key={tab}
            className={`sub-tab${subTab === tab ? ' active' : ''}`}
            role="tab"
            aria-selected={subTab === tab}
            onClick={() => setSubTab(tab)}
          >
            {tab === 'providers' ? 'Approved Suppliers' : 'CMS Crosswalk'}
          </button>
        ))}
      </div>

      {/* ── Providers sub-view ─────────────────────────────── */}
      {subTab === 'providers' && (
        <div className="card">
          {providersErr && (
            <p style={{ color: 'var(--red-600)', fontSize: '.875rem' }}>
              Failed to load providers: {providersErr}
            </p>
          )}
          {!providers && !providersErr && (
            <p className="table-loading">Loading providers…</p>
          )}
          {providers && <ProviderTable providers={providers} />}
        </div>
      )}

      {/* ── Crosswalk sub-view ─────────────────────────────── */}
      {subTab === 'crosswalk' && (
        <div>
          {crosswalkErr && (
            <p style={{ color: 'var(--red-600)', fontSize: '.875rem' }}>
              Failed to load crosswalk: {crosswalkErr}
            </p>
          )}
          {!crosswalk && !crosswalkErr && (
            <p className="table-loading">Loading crosswalk…</p>
          )}
          {crosswalk && <CrosswalkGrid entries={crosswalk} />}
        </div>
      )}
    </div>
  );
}
