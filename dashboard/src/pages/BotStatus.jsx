import { useEffect, useState } from 'react';
import { Activity, Bot, RefreshCw, Wifi } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

export default function BotStatus() {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  async function load() {
    setState({ loading: true, data: null, error: '' });
    try { setState({ loading: false, data: await api.getStatus(), error: '' }); }
    catch (error) { setState({ loading: false, data: null, error: error.message }); }
  }
  useEffect(() => { load(); }, []);
  const gateway = state.data?.gateway;
  const gatewayLabel = gateway?.status === 'connected' ? 'Connected'
    : gateway?.status === 'reconnecting' ? 'Reconnecting' : 'Disconnected';
  return <div className="page-stack">
    <Notice tone="muted" title="Live bot status" message="Discord API availability and the bot process gateway state are reported separately. Gateway status uses the bot's shared SQLite heartbeat." />
    <div className="status-empty">
      <span className="status-orb"><Bot size={26}/></span>
      <p className="eyebrow">KIRTI RUNTIME</p>
      <h2>{state.loading ? 'Checking Discord…' : state.data ? state.data.bot.username : 'Bot status unavailable'}</h2>
      {state.data && <p>Discord API responded for bot ID {state.data.bot.id}.</p>}
      {state.error && <p>{state.error}</p>}
      <div className="status-placeholders">
        <span><Wifi size={16}/> Discord API <b>{state.data ? 'Online' : state.loading ? 'Checking' : 'Unavailable'}</b></span>
        <span><Activity size={16}/> Gateway <b>{state.loading ? 'Checking' : gatewayLabel}</b></span>
      </div>
      {gateway?.lastSeenAt && <p>Last gateway heartbeat: {new Date(gateway.lastSeenAt).toLocaleString()}</p>}
      <button className="outline-button" disabled={state.loading} onClick={load}><RefreshCw size={15}/> Refresh status</button>
    </div>
  </div>;
}
