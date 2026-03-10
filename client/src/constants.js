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

/** Valid CMS spec numbers for Route 3 — GET /api/cms/chunks */
export const CMS_SPEC_NUMBERS = [
  'CMS-002', 'CMS-004', 'CMS-107', 'CMS-118', 'CMS-303', 'CMS-305',
];

/**
 * Canonical requirement text used for the full-sweep evaluator.
 * One entry per SOP gate; fed to POST /api/mtr/{id}/evaluate as requirement_text.
 */
export const EVALUATOR_GATE_REQUIREMENTS = [
  {
    key:   'gate_0',
    label: 'Gate 0 — Packet Completeness',
    text:  'Verify that the MTR packet contains all required fields: heat number, PO/line reference, material specification and revision, chemistry table, mechanical test results, hardness values, and test lab identification. Confirm any conditional fields (Charpy, heat treatment cert, NDT report) are present if required by material type.',
  },
  {
    key:   'gate_1',
    label: 'Gate 1 — Identity & Traceability',
    text:  'Confirm the heat number on the MTR matches the purchase order, the receiving record, and the physical material tag. Verify the PO reference is present and consistent throughout the document.',
  },
  {
    key:   'gate_2',
    label: 'Gate 2 — Technical CTQ',
    text:  'Verify chemistry composition, mechanical properties (yield strength, tensile strength, elongation, reduction of area), Charpy/CVN impact energy, heat treatment traceability, and hardness values all meet the limits defined in the applicable CMS specifications.',
  },
  {
    key:   'gate_3',
    label: 'Gate 3 — Approved Provider',
    text:  'Confirm the test laboratory and process provider named in the MTR appear on the Approved Provider List, are currently Active (not Inactive), hold the correct process code approval, and are approved at the specific facility site rather than just the corporate entity.',
  },
  {
    key:   'gate_4',
    label: 'Gate 4 — Record Lock',
    text:  'Verify all disposition lock fields are present and consistent: CMS revision and date, matched provider IDs, heat and lot number, PO line reference, dispositioner identity, and disposition date.',
  },
];

/** Express SSE agent endpoint path (POST — JSON body, SSE response stream) */
export const AGENT_STREAM_URL = '/agent/evaluate';
