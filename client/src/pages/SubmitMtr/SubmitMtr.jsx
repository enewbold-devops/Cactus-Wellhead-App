import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { submitMtr } from '../../api';
import { ALLOWED_EXTENSIONS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import { fileExt, formatBytes } from '../../utils/format';

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export default function SubmitMtr({ onCaseCreated }) {
  const navigate   = useNavigate();
  const showToast  = useToast();
  const dropRef    = useRef(null);

  const [file,     setFile]     = useState(null);
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [dragOver, setDragOver] = useState(false);

  /* ── File validation ──────────────────────────────────────── */
  function validateAndSet(f) {
    if (!f) return;
    if (!ALLOWED_EXTENSIONS.has(fileExt(f.name))) {
      setError(`Unsupported file type "${fileExt(f.name)}". Allowed: ${[...ALLOWED_EXTENSIONS].join(', ')}`);
      setFile(null);
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setError(`File is too large (${formatBytes(f.size)}). Maximum allowed is 50 MB.`);
      setFile(null);
      return;
    }
    setError('');
    setFile(f);
  }

  /* ── Drag-and-drop handlers ───────────────────────────────── */
  const onDragOver  = useCallback(e => { e.preventDefault(); setDragOver(true);  }, []);
  const onDragLeave = useCallback(()  => setDragOver(false), []);
  const onDrop      = useCallback(e   => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) validateAndSet(dropped);
  }, []);

  /* ── Submit ───────────────────────────────────────────────── */
  async function handleSubmit() {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const { ok, status, body } = await submitMtr(file);
      if (ok) {
        onCaseCreated({
          case_id:      body.case_id,
          filename:     body.filename,
          submitted_at: body.submitted_at,
          last_status:  body.status,
        });
        showToast(`Case created: ${body.case_id.slice(0, 8)}…`, 'success');
        setFile(null);
        navigate(`/status/${body.case_id}`);
      } else {
        setError(body?.error || `Server error ${status}`);
      }
    } catch (err) {
      setError(`Network error — is the API reachable? (${err.message})`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="view-header">
        <h1>MTR Document Intake</h1>
        <p className="view-sub">
          Upload a Mill Test Report for CMS validation. Accepted formats: PDF, DOCX, XLSX, JPG, PNG, TIF.
        </p>
      </div>

      <div className="card upload-card">
        {/* Drop Zone */}
        <div
          ref={dropRef}
          className={`drop-zone${dragOver ? ' drag-over' : ''}`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => document.getElementById('file-input').click()}
          role="button"
          tabIndex={0}
          aria-label="Drop zone — click or drag a file here"
          onKeyDown={e => e.key === 'Enter' && document.getElementById('file-input').click()}
        >
          <span className="drop-zone-icon" aria-hidden="true">📄</span>
          <span className="drop-zone-label">Drop MTR file here or click to browse</span>
          <span className="drop-zone-sub">
            {[...ALLOWED_EXTENSIONS].join(' · ')} · max 50 MB
          </span>
        </div>

        {/* Hidden file input */}
        <input
          id="file-input"
          type="file"
          accept={[...ALLOWED_EXTENSIONS].join(',')}
          style={{ display: 'none' }}
          onChange={e => validateAndSet(e.target.files[0])}
        />

        {/* File preview */}
        {file && (
          <div className="file-preview">
            <span className="file-preview-icon" aria-hidden="true">📎</span>
            <div className="file-preview-info">
              <span className="file-preview-name">{file.name}</span>
              <span className="file-preview-size">{formatBytes(file.size)}</span>
            </div>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setFile(null)}
              aria-label="Remove file"
            >
              Remove
            </button>
          </div>
        )}

        {/* Error */}
        {error && <div className="inline-error" role="alert">{error}</div>}

        {/* Submit */}
        <div className="upload-actions">
          <button
            className="btn btn-primary"
            disabled={!file || loading}
            onClick={handleSubmit}
          >
            {loading
              ? <><span className="spinner" aria-hidden="true" /> Submitting…</>
              : 'Submit MTR'
            }
          </button>
        </div>
      </div>
    </div>
  );
}
