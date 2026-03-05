/** App-wide constants */

export const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.docx', '.xlsx', '.jpg', '.jpeg', '.png', '.tif', '.tiff',
]);

export const POLL_INTERVAL_MS = 5000;

export const TERMINAL_STATUSES = new Set([
  'validation_ready', 'under_review',
  'accepted', 'accepted_with_conditions',
  'rejected', 'deviation_required',
  'failed', 'vectorize_failed', 'queue_error',
]);

/** Maps API status key → [badgeClass, displayLabel] */
export const STATUS_BADGE = {
  queued:                   ['badge--gray',    'Queued'],
  processing:               ['badge--amber',   'Processing'],
  complete:                 ['badge--amber',   'Docling Complete'],
  vectorizing:              ['badge--amber',   'Vectorizing'],
  validation_ready:         ['badge--blue',    'Validation Ready'],
  under_review:             ['badge--amber',   'Under Review'],
  accepted:                 ['badge--emerald', 'Accepted'],
  accepted_with_conditions: ['badge--amber',   'Accepted w/ Conditions'],
  rejected:                 ['badge--red',     'Rejected'],
  deviation_required:       ['badge--red',     'Deviation Required'],
  failed:                   ['badge--red',     'Failed'],
  vectorize_failed:         ['badge--red',     'Vectorize Failed'],
  queue_error:              ['badge--red',     'Queue Error'],
};

export const HISTORY_KEY = 'cactus_mtr_history';
export const HISTORY_MAX = 50;

/** Statuses that cause the validation panel to appear */
export const VALIDATION_SHOW_STATUSES = new Set([
  'validation_ready', 'under_review', 'accepted',
  'accepted_with_conditions', 'rejected', 'deviation_required',
]);

export const ARTIFACT_LABELS = {
  raw:             'Raw File',
  markdown:        'Markdown',
  chunks_jsonl:    'Chunks JSONL',
  structured_json: 'Structured JSON',
  validation_json: 'Validation Report',
};
