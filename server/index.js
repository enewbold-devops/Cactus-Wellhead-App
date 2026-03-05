/* =============================================================
   Cactus Wellhead MTR Portal — Express Server
   - Proxies /api/* to Azure Functions (AZURE_FUNCTIONS_URL)
   - Serves built React client from /public in production
   - Falls back all non-API routes to index.html (SPA support)
   ============================================================= */
'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express = require('express');
const path    = require('path');
const cors    = require('cors');
const proxy   = require('./routes/proxy');

const app  = express();
const PORT = process.env.PORT || 8080;

/* ── Middleware ─────────────────────────────────────────────── */
app.use(cors());
app.use(express.json());

/* ── API proxy — all /api/* traffic → Azure Functions ─────── */
app.use('/api', proxy);

/* ── Serve React build (production) ────────────────────────── */
const CLIENT_DIST = path.join(__dirname, 'public');
app.use(express.static(CLIENT_DIST));

/* ── SPA fallback — sends index.html for all non-API routes ── */
app.get('*', (req, res) => {
  res.sendFile(path.join(CLIENT_DIST, 'index.html'));
});

/* ── Start ──────────────────────────────────────────────────── */
app.listen(PORT, () => {
  const fnUrl = process.env.AZURE_FUNCTIONS_URL || '(not set)';
  console.log(`[server] Listening on http://localhost:${PORT}`);
  console.log(`[server] Azure Functions proxy → ${fnUrl}/api`);
});
