import { Info, ShieldAlert, TriangleAlert } from 'lucide-react';

const ICONS = { info: Info, warning: TriangleAlert, muted: ShieldAlert };
export default function Notice({ tone = 'info', title, message, action, icon }) {
  const Icon = ICONS[tone] ?? Info;
  return <section className={`notice notice-${tone}`} role="status"><span className="notice-icon">{icon ?? <Icon size={18} />}</span><div className="notice-copy"><strong>{title}</strong><p>{message}</p></div>{action && <div className="notice-action">{action}</div>}</section>;
}
