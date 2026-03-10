/**
 * useEvaluator.js
 *
 * Manages all state for the agentic RAG evaluator panel.
 * The hook drives a sequential sweep of EVALUATOR_GATE_REQUIREMENTS,
 * calling POST /agent/evaluate for each gate requirement and updating
 * per-entry state as SSE tokens arrive.
 *
 * The OpenAI call happens inside Express (`/agent/evaluate`), keeping
 * OPENAI_API_KEY out of the browser. Route 7 calls are also proxied
 * through Express. This hook only orchestrates fetch state.
 */
import { useCallback, useRef, useState } from 'react';
import { AGENT_STREAM_URL, EVALUATOR_GATE_REQUIREMENTS } from '../constants';

const IDLE_ENTRY = (req) => ({
  key:             req.key,
  label:           req.label,
  requirementText: req.text,
  status:          'idle',   // idle | fetching | streaming | done | error
  streamedText:    '',
  verdict:         null,     // null | 'pass' | 'fail' | 'review'
  confidence:      null,
  evidence:        null,     // { mtr_hits, cms_hits, confidence_summary }
  errorMessage:    '',
});

const MANUAL_IDLE = (requirementText) => ({
  key:             `manual_${Date.now()}`,
  label:           'Manual Query',
  requirementText,
  status:          'idle',
  streamedText:    '',
  verdict:         null,
  confidence:      null,
  evidence:        null,
  errorMessage:    '',
});

export function useEvaluator() {
  const [results,   setResults]   = useState([]); // array of entry objects above
  const [isRunning, setIsRunning] = useState(false);
  const abortRef = useRef(null); // AbortController for the active fetch

  /* ── State helpers ─────────────────────────────────────────── */

  const updateEntry = useCallback((key, patch) => {
    setResults(prev =>
      prev.map(e => e.key === key ? { ...e, ...patch } : e)
    );
  }, []);

  const appendToken = useCallback((key, token) => {
    setResults(prev =>
      prev.map(e =>
        e.key === key ? { ...e, streamedText: e.streamedText + token } : e
      )
    );
  }, []);

  /* ── Core streaming logic for a single requirement ────────── */

  /**
   * Streams one requirement evaluation from the Express SSE agent.
   * Updates entry state incrementally as tokens arrive.
   * Returns when the `done` event is received or an error occurs.
   */
  const streamRequirement = useCallback(async (caseId, entry) => {
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    updateEntry(entry.key, { status: 'fetching', streamedText: '', verdict: null, confidence: null, evidence: null, errorMessage: '' });

    let resp;
    try {
      resp = await fetch(AGENT_STREAM_URL, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ caseId, requirementText: entry.requirementText }),
        signal:  ctrl.signal,
      });
    } catch (err) {
      if (err.name === 'AbortError') {
        updateEntry(entry.key, { status: 'error', errorMessage: 'Cancelled' });
        return;
      }
      updateEntry(entry.key, { status: 'error', errorMessage: `Network error: ${err.message}` });
      return;
    }

    if (!resp.ok || !resp.body) {
      updateEntry(entry.key, { status: 'error', errorMessage: `Agent returned HTTP ${resp.status}` });
      return;
    }

    updateEntry(entry.key, { status: 'streaming' });

    const reader  = resp.body.getReader();
    const decoder = new TextDecoder();
    let   buffer  = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // keep incomplete trailing line

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          if (trimmed.startsWith('event:')) {
            // named event – handled on next data line; nothing to do here
            continue;
          }

          if (trimmed.startsWith('data:')) {
            const raw = trimmed.slice(5).trim();
            let parsed;
            try { parsed = JSON.parse(raw); } catch { continue; }

            // Detect named event type from preceding buffer context
            // We track last event name via a simple flag approach:
            // The server sends `event: evidence` then `data: {...}`,
            // `event: done` then `data: {...}`, otherwise plain data tokens.
            if (typeof parsed === 'string') {
              // Plain token
              appendToken(entry.key, parsed);
            } else if (parsed?.verdict !== undefined && parsed?.confidence !== undefined && parsed?.evidence !== undefined) {
              // done event
              updateEntry(entry.key, {
                status:     'done',
                verdict:    parsed.verdict,
                confidence: parsed.confidence,
                evidence:   parsed.evidence,
              });
            } else if (parsed?.mtr_hits !== undefined || parsed?.cms_hits !== undefined) {
              // evidence event
              updateEntry(entry.key, { evidence: parsed });
            } else if (parsed?.error) {
              updateEntry(entry.key, { status: 'error', errorMessage: parsed.error });
            }
          }
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        updateEntry(entry.key, { status: 'error', errorMessage: `Stream read error: ${err.message}` });
      }
    } finally {
      reader.releaseLock();
    }
  }, [updateEntry, appendToken]);

  /* ── Public API ────────────────────────────────────────────── */

  /**
   * Run all five gate requirements sequentially.
   */
  const runSweep = useCallback(async (caseId) => {
    if (isRunning || !caseId) return;
    const entries = EVALUATOR_GATE_REQUIREMENTS.map(IDLE_ENTRY);
    setResults(entries);
    setIsRunning(true);

    for (const entry of entries) {
      await streamRequirement(caseId, entry);
      // Check if aborted between iterations
      if (abortRef.current?.signal.aborted) break;
    }

    setIsRunning(false);
  }, [isRunning, streamRequirement]);

  /**
   * Evaluate a single ad-hoc requirement typed by the operator.
   * Appends to the results list rather than replacing it.
   */
  const runSingle = useCallback(async (caseId, requirementText) => {
    if (!caseId || !requirementText?.trim()) return;
    const entry = MANUAL_IDLE(requirementText.trim());
    setResults(prev => [...prev, entry]);
    setIsRunning(true);
    await streamRequirement(caseId, entry);
    setIsRunning(false);
  }, [isRunning, streamRequirement]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Abort any in-flight stream and reset all results.
   */
  const reset = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setResults([]);
    setIsRunning(false);
  }, []);

  return { results, isRunning, runSweep, runSingle, reset };
}
