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
// Note: express.json() is intentionally NOT registered before the proxy.
// Adding it here would buffer the request body and break multipart stream
// forwarding to Azure Functions for MTR file uploads.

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
const server = app.listen(PORT, () => {
  const fnUrl = process.env.AZURE_FUNCTIONS_URL || '(not set)';
  console.log(`[server] Listening on http://localhost:${PORT}`);
  console.log(`[server] Azure Functions proxy → ${fnUrl}/api`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[server] Port ${PORT} is already in use. Run:\n  netstat -ano | findstr :${PORT}\nthen kill the PID with:\n  taskkill /PID <PID> /F`);
    process.exit(1);
  } else {
    throw err;
  }
});
