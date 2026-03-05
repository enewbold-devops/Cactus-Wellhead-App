/* =============================================================
   routes/proxy.js
   Forwards all /api/* requests to the Azure Functions host.
   AZURE_FUNCTIONS_URL is read from process.env (never exposed
   to the browser).
   ============================================================= */
'use strict';

const express = require('express');
const fetch   = require('node-fetch');
const router  = express.Router();

const getFnBase = () => {
  const url = process.env.AZURE_FUNCTIONS_URL;
  if (!url) throw new Error('AZURE_FUNCTIONS_URL env var is not set');
  return url.replace(/\/$/, '');
};

/* ── Generic forwarder ──────────────────────────────────────── */
router.all('*', async (req, res) => {
  const base    = getFnBase();
  const target  = `${base}/api${req.path}${req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''}`;

  const isMultipart = (req.headers['content-type'] || '').includes('multipart/form-data');

  const fetchOptions = {
    method:  req.method,
    headers: {},
  };

  /* Forward content-type for non-multipart POST bodies.
     For multipart (file uploads) we pass the raw request stream. */
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (isMultipart) {
      // Pipe the raw request stream so the multipart boundary is preserved.
      // content-type carries the boundary token — must be forwarded verbatim.
      // content-length must also be forwarded; without it node-fetch uses
      // chunked transfer encoding which Azure Functions rejects.
      fetchOptions.body = req;
      fetchOptions.headers['content-type']   = req.headers['content-type'];
      if (req.headers['content-length']) {
        fetchOptions.headers['content-length'] = req.headers['content-length'];
      }
    } else if (req.body && Object.keys(req.body).length) {
      fetchOptions.body    = JSON.stringify(req.body);
      fetchOptions.headers['content-type'] = 'application/json';
    }
  }

  try {
    const upstream = await fetch(target, fetchOptions);
    const text     = await upstream.text();

    res.status(upstream.status);

    // Forward content-type from upstream
    const ct = upstream.headers.get('content-type');
    if (ct) res.setHeader('Content-Type', ct);

    res.send(text);
  } catch (err) {
    console.error('[proxy] Error forwarding to Azure Functions:', err.message);
    res.status(502).json({ error: 'Proxy error — Azure Functions unreachable', detail: err.message });
  }
});

module.exports = router;
