import { useCallback, useState } from 'react';
import { HISTORY_KEY, HISTORY_MAX } from '../constants';

function readStorage() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); }
  catch { return []; }
}

function writeStorage(arr) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(arr.slice(0, HISTORY_MAX)));
}

export function useHistory() {
  const [entries, setEntries] = useState(() => readStorage());

  const sync = useCallback(() => {
    setEntries(readStorage());
  }, []);

  const add = useCallback((entry) => {
    const arr = readStorage().filter(e => e.case_id !== entry.case_id);
    arr.unshift(entry);
    writeStorage(arr);
    setEntries(arr.slice(0, HISTORY_MAX));
  }, []);

  const updateStatus = useCallback((caseId, status) => {
    const arr = readStorage().map(e =>
      e.case_id === caseId ? { ...e, last_status: status } : e
    );
    writeStorage(arr);
    setEntries(arr.slice(0, HISTORY_MAX));
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(HISTORY_KEY);
    setEntries([]);
  }, []);

  return { entries, add, updateStatus, clear, sync };
}
