import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw, Server } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

const DISCORD_SNOWFLAKE = /^\d{17,20}$/;

function validateServer(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (typeof entry.id !== 'string' || !DISCORD_SNOWFLAKE.test(entry.id)) return null;
  if (typeof entry.name !== 'string' || !entry.name.trim()) return null;

  const name = entry.name.trim().slice(0, 100);
  const iconUrl = typeof entry.iconUrl === 'string' && /^https:\/\//.test(entry.iconUrl)
    ? entry.iconUrl
    : null;
  const memberCount = Number.isSafeInteger(entry.memberCount) && entry.memberCount >= 0
    ? entry.memberCount
    : null;

  return { id: entry.id, name, iconUrl, memberCount };
}

export default function Servers({ onNavigate }) {
  const [state, setState] = useState({ loading: true, servers: [], error: '', malformedCount: 0 });

  useEffect(() => {
    let active = true;
    api.getServers().then((data) => {
      if (!active) return;
      if (!Array.isArray(data?.servers)) {
        setState({ loading: false, servers: [], error: 'The backend returned an invalid server list.', malformedCount: 0 });
        return;
      }

      const servers = [];
      const seenIds = new Set();
      let malformedCount = 0;
      for (const entry of data.servers) {
        const server = validateServer(entry);
        if (!server || seenIds.has(server.id)) {
          malformedCount += 1;
          continue;
        }
        seenIds.add(server.id);
        servers.push(server);
      }

      setState({ loading: false, servers, error: '', malformedCount });
    }).catch((error) => {
      if (active) setState({ loading: false, servers: [], error: error.message, malformedCount: 0 });
    });
    return () => { active = false; };
  }, []);

  return <div className="page-stack">
    <Notice tone="muted" title="Access is always verified server-side" message="This page displays only servers returned by the authenticated backend. Server settings and moderation actions are checked separately for each permission." />
    {state.loading && <div className="loading-card"><RefreshCw className="spin" size={18} /> Loading servers from KIRTI API…</div>}
    {!state.loading && state.error && <div className="empty-panel"><span className="empty-icon"><Server size={21} /></span><h3>Server list unavailable</h3><p>{state.error}</p><button className="outline-button" onClick={() => window.location.reload()}>Retry <RefreshCw size={14} /></button></div>}
    {!state.loading && !state.error && state.malformedCount > 0 && <Notice tone="warning" title="Some server entries were ignored" message={`${state.malformedCount} malformed or duplicate server entry${state.malformedCount === 1 ? ' was' : 's were'} not displayed.`} />}
    {!state.loading && !state.error && state.servers.length === 0 && <div className="empty-panel"><span className="empty-icon"><Server size={21} /></span><h3>{state.malformedCount > 0 ? 'No valid servers returned' : 'No servers returned'}</h3><p>Sign in and ensure the backend has verified your Discord administration or moderation permissions (Manage Server, Administrator, or a supported moderation permission).</p></div>}
    {!state.loading && state.servers.length > 0 && <div className="server-grid">{state.servers.map((server) => <button className="server-card" key={server.id} onClick={() => { sessionStorage.setItem('kirti-selected-guild', server.id); onNavigate('overview'); }}><span className="server-avatar">{server.iconUrl ? <img src={server.iconUrl} alt="" /> : (server.name[0] ?? '?')}</span><span><strong>{server.name}</strong><small>{server.memberCount !== null ? `${server.memberCount.toLocaleString()} members` : 'Discord server'}</small></span><ArrowRight size={16} /></button>)}</div>}
  </div>;
}
