import { Command, LayoutDashboard, Radio, Server, Settings2, Shield, ShieldAlert, ScrollText, Sparkles } from 'lucide-react';

const navigation = [
  { label: 'Workspace', items: [{ id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'servers', label: 'Servers', icon: Server }] },
  { label: 'Configuration', items: [{ id: 'moderation', label: 'Moderation', icon: Shield }, { id: 'automod', label: 'AutoMod', icon: ShieldAlert }, { id: 'welcome', label: 'Welcome', icon: Sparkles }, { id: 'logging', label: 'Logging', icon: ScrollText }, { id: 'commands', label: 'Commands', icon: Command }] },
  { label: 'System', items: [{ id: 'status', label: 'Bot status', icon: Radio }, { id: 'settings', label: 'Settings', icon: Settings2 }] },
];

export default function Sidebar({ activePage, onNavigate, mobileOpen }) {
  return (
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#overview" onClick={(event) => { event.preventDefault(); onNavigate('overview'); }}>
        <img src="/brand-mark.svg" alt="" className="brand-icon" />
        <span className="brand-copy"><strong>KIRTI</strong><small>CONTROL CENTER</small></span>
        <span className="brand-version">BETA</span>
      </a>
      <div className="workspace-select"><span className="workspace-glyph">K</span><span><strong>My workspace</strong><small>Discord dashboard</small></span><span className="workspace-caret">⌄</span></div>
      <nav className="side-nav" aria-label="Main navigation">
        {navigation.map((group) => <div className="nav-group" key={group.label}>
          <p className="nav-group-title">{group.label}</p>
          {group.items.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${activePage === id ? 'nav-active' : ''}`} onClick={() => onNavigate(id)} aria-current={activePage === id ? 'page' : undefined}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{id === 'automod' && <span className="nav-indicator" />}</button>)}
        </div>)}
      </nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon"><Sparkles size={16} /></span><strong>Made for better communities</strong><p>Manage your Discord server with clarity and control.</p></div><div className="sidebar-meta"><span className="online-dot" /> KIRTI dashboard <span>v0.1</span></div></div>
    </aside>
  );
}
