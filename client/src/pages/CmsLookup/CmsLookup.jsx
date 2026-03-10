import { useEffect, useState } from 'react';
import { getCrosswalk, getCmsChunks, getProviders } from '../../api';
import CrosswalkGrid from '../../components/CrosswalkGrid/CrosswalkGrid';
import ProviderTable from '../../components/ProviderTable/ProviderTable';
import { CMS_SPEC_NUMBERS } from '../../constants';

export default function CmsLookup() {
  const [subTab,        setSubTab]        = useState('providers');
  const [providers,     setProviders]     = useState(null);
  const [crosswalk,     setCrosswalk]     = useState(null);
  const [providersErr,  setProvidersErr]  = useState('');
  const [crosswalkErr,  setCrosswalkErr]  = useState('');
  const [loadedProv,    setLoadedProv]    = useState(false);
  const [loadedCross,   setLoadedCross]   = useState(false);

  // CMS Specs sub-tab state
  const [selectedSpec,  setSelectedSpec]  = useState(CMS_SPEC_NUMBERS[0]);
  const [chunks,        setChunks]        = useState(null);
  const [chunksErr,     setChunksErr]     = useState('');
  const [chunksLoading, setChunksLoading] = useState(false);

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

  /* ── Load CMS chunks on demand ───────────────────────────── */
  function loadChunks() {
    setChunks(null);
    setChunksErr('');
    setChunksLoading(true);
    getCmsChunks(selectedSpec)
      .then(({ ok, body }) => {
        if (!ok) throw new Error(body?.error || 'Load failed');
        setChunks(body);
      })
      .catch(err => setChunksErr(err.message))
      .finally(() => setChunksLoading(false));
  }

  return (
    <div>
      <div className="view-header">
        <h1>CMS Lookup</h1>
        <p className="view-sub">Browse the approved supplier list, CMS-to-process-code crosswalk, and CMS specification text.</p>
      </div>

      <div className="sub-tabs" role="tablist">
        {['providers', 'crosswalk', 'specs'].map(tab => (
          <button
            key={tab}
            className={`sub-tab${subTab === tab ? ' active' : ''}`}
            role="tab"
            aria-selected={subTab === tab}
            onClick={() => setSubTab(tab)}
          >
            {tab === 'providers' ? 'Approved Suppliers' : tab === 'crosswalk' ? 'CMS Crosswalk' : 'CMS Specs'}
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

      {/* ── CMS Specs sub-view ─────────────────────────────── */}
      {subTab === 'specs' && (
        <div>
          <div className="card">
            <div className="cms-spec-picker">
              <label htmlFor="spec-select" className="meta-label">Specification</label>
              <select
                id="spec-select"
                className="spec-select"
                value={selectedSpec}
                onChange={e => { setSelectedSpec(e.target.value); setChunks(null); setChunksErr(''); }}
              >
                {CMS_SPEC_NUMBERS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button className="btn btn-primary" onClick={loadChunks} disabled={chunksLoading}>
                {chunksLoading ? 'Loading…' : 'Load Spec'}
              </button>
            </div>

            {chunksErr && (
              <p style={{ color: 'var(--red-600)', fontSize: '.875rem', marginTop: '.75rem' }}>
                Failed to load spec: {chunksErr}
              </p>
            )}

            {!chunks && !chunksErr && !chunksLoading && (
              <p className="table-loading" style={{ marginTop: '.75rem' }}>
                Select a specification and click Load Spec.
              </p>
            )}
          </div>

          {chunks && (
            <div className="spec-chunks-list">
              {(Array.isArray(chunks) ? chunks : chunks.chunks ?? []).map((chunk, i) => (
                <div key={i} className="spec-chunk-card card">
                  <div className="spec-chunk-header">
                    {chunk.section_header && (
                      <span className="spec-chunk-title">{chunk.section_header}</span>
                    )}
                    <div className="spec-chunk-meta">
                      {chunk.canonical_section && (
                        <span className="cms-chip">{chunk.canonical_section}</span>
                      )}
                      {chunk.page_number != null && (
                        <span className="spec-chunk-page">p. {chunk.page_number}</span>
                      )}
                    </div>
                  </div>
                  <pre className="spec-chunk-text">{chunk.text ?? chunk.content ?? ''}</pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
