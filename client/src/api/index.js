/**
 * api/index.js
 * All Azure Function route wrappers.
 * BASE_URL is '/api' — in dev Vite proxies to Express (:8080),
 * in production Express serves the built client and proxies /api itself.
 */

const BASE_URL = '/api';

async function request(path, options = {}) {
  const resp = await fetch(`${BASE_URL}${path}`, options);
  const body = await resp.json().catch(() => null);
  return { ok: resp.ok, status: resp.status, body };
}

/** POST /api/mtr/intake — multipart file upload */
export async function submitMtr(file) {
  const form = new FormData();
  form.append('file', file, file.name);
  return request('/mtr/intake', { method: 'POST', body: form });
}

/** GET /api/mtr/{caseId}/status */
export async function getMtrStatus(caseId) {
  return request(`/mtr/${encodeURIComponent(caseId)}/status`);
}

/** GET /api/mtr/{caseId}/validation */
export async function getMtrValidation(caseId) {
  return request(`/mtr/${encodeURIComponent(caseId)}/validation`);
}

/** GET /api/cms/providers */
export async function getProviders() {
  return request('/cms/providers');
}

/** GET /api/cms/crosswalk */
export async function getCrosswalk() {
  return request('/cms/crosswalk');
}

/** GET /api/cms/chunks?cms_number=<CMS-XXX> */
export async function getCmsChunks(cmsNumber) {
  return request(`/cms/chunks?cms_number=${encodeURIComponent(cmsNumber)}`);
}

/**
 * POST /api/mtr/{caseId}/evaluate
 * Returns { mtr_hits, cms_hits, confidence_summary }
 * @param {string} caseId
 * @param {string} requirementText
 * @param {object} options  — top_k, min_score, semantic_classes, cms_numbers, include_cms
 */
export async function evaluateRequirement(caseId, requirementText, options = {}) {
  return request(`/mtr/${encodeURIComponent(caseId)}/evaluate`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ requirement_text: requirementText, ...options }),
  });
}
