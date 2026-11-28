import { Shield, UserRoundX, Clock3, Trash2 } from 'lucide-react';
import Notice from '../components/Notice.jsx';

const tools = [{ name: 'Member actions', detail: 'Ban, unban, kick, and timeout controls', icon: UserRoundX }, { name: 'Warnings', detail: 'Persistent warning history and removal', icon: Shield }, { name: 'Message cleanup', detail: 'Bulk-delete eligible recent messages', icon: Trash2 }, { name: 'Slowmode', detail: 'Set or disable channel slowmode', icon: Clock3 }];
export default function Moderation() {
  return <div className="page-stack"><Notice tone="muted" title="Configuration UI only" message="Moderation actions remain available through the existing Discord commands. Dashboard controls are not connected to a backend and cannot perform actions yet." /><div className="feature-grid">{tools.map(({ name, detail, icon: Icon }) => <article className="feature-card" key={name}><span className="feature-icon"><Icon size={19} /></span><h3>{name}</h3><p>{detail}</p><span className="coming-soon">UI preview · API pending</span></article>)}</div></div>;
}
