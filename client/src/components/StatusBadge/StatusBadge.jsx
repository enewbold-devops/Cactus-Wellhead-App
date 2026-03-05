import { STATUS_BADGE } from '../../constants';

export default function StatusBadge({ statusKey }) {
  const [cls, label] = STATUS_BADGE[statusKey] || ['badge--gray', statusKey || '—'];
  return <span className={`badge ${cls}`}>{label}</span>;
}
