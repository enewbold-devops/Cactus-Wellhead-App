/* =============================================================
   routes/agent.js
   POST /agent/evaluate
   1. Calls Azure Functions Route 7 (POST /api/mtr/{caseId}/evaluate)
      to retrieve vector-search evidence (mtr_hits + cms_hits).
   2. Opens an OpenAI Chat Completions stream using the evidence as
      grounding context.
   3. Relays tokens to the browser as Server-Sent Events (SSE).
   4. On stream completion, emits a final `done` SSE event carrying
      { verdict, confidence } extracted from the model output.

   AZURE_FUNCTIONS_URL and OPENAI_API_KEY must be set in the
   environment (process.env / App Service Application Settings).
   ============================================================= */
'use strict';

const express = require('express');
const fetch   = require('node-fetch');
const OpenAI  = require('openai');

const router = express.Router();

/* ── Helpers ─────────────────────────────────────────────────── */

function getEnv(key) {
  const val = process.env[key];
  if (!val) throw new Error(`Environment variable ${key} is not set`);
  return val;
}

/**
 * Call Azure Functions Route 7 and return the parsed JSON body.
 * Throws on non-2xx or network failure.
 */
async function fetchEvidenceFromRoute7(caseId, requirementText, options = {}) {
  const base   = getEnv('AZURE_FUNCTIONS_URL').replace(/\/$/, '');
  const url    = `${base}/api/mtr/${encodeURIComponent(caseId)}/evaluate`;
  const body   = { requirement_text: requirementText, ...options };

  const resp = await fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });

  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(`Route 7 returned ${resp.status}: ${text.slice(0, 200)}`);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Route 7 returned non-JSON: ${text.slice(0, 200)}`);
  }
}

/**
 * Build the grounding system prompt injected with vector-search evidence.
 */
function buildSystemPrompt(evidence) {
  const { mtr_hits = [], cms_hits = [] } = evidence;

  const fmtHits = (hits) =>
    hits.length === 0
      ? '  (no hits returned)'
      : hits
          .map(
            (h, i) =>
              `  [${i + 1}] chunk_id=${h.chunk_id ?? 'n/a'}  score=${(h.score ?? 0).toFixed(3)}\n` +
              `      ${(h.text ?? '').slice(0, 400).replace(/\n/g, ' ')}`
          )
          .join('\n');

  return `You are a Cactus Wellhead MTR Quality Reviewer.
Your role is to evaluate a single quality requirement against evidence extracted from an MTR (Mill Test Report) document and authoritative CMS (Cactus Master Specification) rule text.

EVIDENCE — MTR DOCUMENT HITS (ranked by cosine similarity):
${fmtHits(mtr_hits)}

EVIDENCE — CMS AUTHORITATIVE RULE HITS (ranked by cosine similarity):
${fmtHits(cms_hits)}

INSTRUCTIONS:
1. Read the requirement carefully.
2. Assess whether the MTR evidence satisfies, contradicts, or is ambiguous against the CMS rules.
3. State your verdict as exactly one of: PASS, FAIL, or REVIEW.
   - PASS:   MTR evidence clearly meets the requirement per CMS rules.
   - FAIL:   MTR evidence clearly does not meet the requirement per CMS rules.
   - REVIEW: Evidence is ambiguous, incomplete, or requires human Quality judgment.
4. Cite the specific chunk_id values that support your verdict.
5. Explain any gaps, contradictions, or ambiguities you observe.
6. End your response with EXACTLY this JSON block (no trailing text after it):

{"verdict":"<pass|fail|review>","confidence":<0.00-1.00>}`;
}

/**
 * Extract { verdict, confidence } from the completed response text.
 * Falls back to "review" / 0 if the JSON block is missing or malformed.
 */
function parseVerdict(text) {
  const match = text.match(/\{[\s\S]*"verdict"\s*:\s*"(pass|fail|review)"[\s\S]*"confidence"\s*:\s*(\d+(?:\.\d+)?)[\s\S]*\}/i);
  if (!match) return { verdict: 'review', confidence: 0 };
  return {
    verdict:    match[1].toLowerCase(),
    confidence: parseFloat(match[2]),
  };
}

/* ── Route ───────────────────────────────────────────────────── */

router.post('/evaluate', async (req, res) => {
  // express.json() is NOT mounted globally (to protect multipart proxy).
  // We parse the body manually here since this is a standard JSON route.
  let rawBody = '';
  req.setEncoding('utf8');
  req.on('data', chunk => { rawBody += chunk; });
  req.on('end', async () => {
    let parsed;
    try {
      parsed = JSON.parse(rawBody || '{}');
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }

    const { caseId, requirementText, top_k, min_score, semantic_classes, cms_numbers } = parsed;

    if (!caseId || !requirementText) {
      return res.status(400).json({ error: 'caseId and requirementText are required' });
    }

    /* ── 1. Set SSE headers — commit before any async work ───── */
    res.setHeader('Content-Type',  'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection',    'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering if present
    res.flushHeaders();

    const send = (event, data) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const sendToken = (token) => {
      res.write(`data: ${JSON.stringify(token)}\n\n`);
    };

    try {
      /* ── 2. Fetch evidence from Route 7 ──────────────────── */
      const evidenceOptions = {};
      if (top_k          != null) evidenceOptions.top_k           = top_k;
      if (min_score      != null) evidenceOptions.min_score       = min_score;
      if (semantic_classes)       evidenceOptions.semantic_classes = semantic_classes;
      if (cms_numbers)            evidenceOptions.cms_numbers      = cms_numbers;

      const evidence = await fetchEvidenceFromRoute7(caseId, requirementText, evidenceOptions);
      send('evidence', evidence);

      /* ── 3. Stream OpenAI response ───────────────────────── */
      const openai = new OpenAI({ 
        baseUrl: getEnv("OPENAI_BASE_URL"), // optional custom base URL (e.g. Azure OpenAI)
        apiKey: getEnv('OPENAI_API_KEY') 
    });

      const stream = await openai.chat.completions.create({
        model:       process.env.OPENAI_DEPLOYMENT || 'gpt-4o-mini',
        stream:      true,
        //temperature: 0.1,
        messages: [
          { role: 'system',  content: buildSystemPrompt(evidence) },
          { role: 'user',    content: `Requirement to evaluate:\n\n${requirementText}` },
        ],
      });

      let fullText = '';

      for await (const chunk of stream) {
        const token = chunk.choices?.[0]?.delta?.content;
        if (token) {
          fullText += token;
          sendToken(token);
        }
      }

      /* ── 4. Emit final done event with verdict ───────────── */
      const verdict = parseVerdict(fullText);
      send('done', { ...verdict, evidence });

    } catch (err) {
      console.error('[agent/evaluate] Error:', err.message);
      send('error', { error: err.message });
    } finally {
      res.end();
    }
  });
});

module.exports = router;
