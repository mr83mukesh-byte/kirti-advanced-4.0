import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw, Server } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

export default function Servers({ onNavigate }) {
  const [state, setState] = useState({ loading: true, servers: [], error: '' });
  useEffect(() => {
    let active = true;
    api.getServers().then((data) => {
      if (active) setState({ loading: false, servers: Array.isArray(data?.servers) ? data.servers : [], error: '' });
    }).catch((error) => { if (active) setState({ loading: false, servers: [], error: error.message }); });
    return () => { active = false; };
  }, []);

  return <div className="page-stack">
    <Notice tone="muted" title="Access is always verified server-side" message="This page displays only servers returned by the authenticated backend. The browser does not decide which servers you can administer." />
    {state.loading && <div className="loading-card"><RefreshCw className="spin" size={18} /> Loading servers from KIRTI API…</div>}
    {!state.loading && state.error && <div className="empty-panel"><span className="empty-icon"><Server size={21} /></span><h3>Server list unavailable</h3><p>{state.error}</p><button className="outline-button" onClick={() => window.location.reload()}>Retry <RefreshCw size={14} /></button></div>}
    {!state.loading && !state.error && state.servers.length === 0 && <div className="empty-panel"><span className="empty-icon"><Server size={21} /></span><h3>No manageable servers returned</h3><p>Sign in and ensure the backend has verified your Discord Manage Server or Administrator permission.</p></div>}
    {!state.loading && state.servers.length > 0 && <div className="server-grid">{state.servers.map((server) => <button className="server-card" key={server.id} onClick={() => { sessionStorage.setItem('kirti-selected-guild', server.id); onNavigate('overview'); }}><span className="server-avatar">{server.iconUrl ? <img src={server.iconUrl} alt="" /> : (server.name?.[0] ?? '?')}</span><span><strong>{server.name}</strong><small>{Number.isFinite(server.memberCount) ? `${server.memberCount.toLocaleString()} members` : 'Discord server'}</small></span><ArrowRight size={16} /></button>)}</div>}
  </div>;
}
