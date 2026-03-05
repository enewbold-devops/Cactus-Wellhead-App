import { useCallback, useEffect, useRef } from 'react';
import { getMtrStatus } from '../api';
import { POLL_INTERVAL_MS, TERMINAL_STATUSES } from '../constants';
import { useToast } from '../context/ToastContext';

/**
 * usePolling — polls GET /mtr/{caseId}/status every POLL_INTERVAL_MS.
 * Stops automatically when a terminal status is received.
 * Restarts correctly whenever caseId changes (fixes nav-away bug).
 *
 * @param {string|null} caseId  — the case to poll; null stops polling
 * @param {function}    onResult — called with the full API body on each success
 */
export function usePolling(caseId, onResult) {
  const showToast   = useToast();
  const timerRef    = useRef(null);
  const onResultRef = useRef(onResult);

  // Keep ref current so the interval closure always calls the latest handler
  onResultRef.current = onResult;

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!caseId) { stop(); return; }

    let cancelled = false;

    async function tick() {
      try {
        const { ok, status, body } = await getMtrStatus(caseId);
        if (cancelled) return;

        if (!ok) {
          stop();
          const msg = status === 404
            ? `Case not found: ${caseId}`
            : `Error ${status}: ${body?.error || 'Unknown'}`;
          showToast(msg, 'error');
          return;
        }

        onResultRef.current(body);

        if (TERMINAL_STATUSES.has(body.status)) stop();
      } catch (err) {
        if (!cancelled) {
          stop();
          showToast(`Network error polling status: ${err.message}`, 'error');
        }
      }
    }

    // Fire immediately, then every interval
    tick();
    timerRef.current = setInterval(tick, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      stop();
    };
  }, [caseId, stop, showToast]);

  return { stop, isPolling: timerRef.current !== null };
}
