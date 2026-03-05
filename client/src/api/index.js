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
