import { useEffect, useState } from 'react';
import { Activity, Bot, RefreshCw, Wifi, Save } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

const PRESENCE_OPTIONS = [
  { value: 'online', label: 'Online', description: 'Green — available' },
  { value: 'idle', label: 'Idle', description: 'Yellow — away' },
  { value: 'dnd', label: 'Do Not Disturb', description: 'Red — notifications muted' },
  { value: 'invisible', label: 'Invisible', description: 'Appears offline' },
];

export default function BotStatus() {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  const [selectedPresence, setSelectedPresence] = useState('online');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  async function load() {
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const data = await api.getStatus();
      setState({ loading: false, data, error: '' });
      setSelectedPresence(data.presence || 'online');
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message }));
    }
  }
  useEffect(() => { load(); }, []);
  async function savePresence() {
    setSaving(true);
    setMessage('');
    try {
      const result = await api.setPresence(selectedPresence);
      setState((current) => ({ ...current, data: { ...current.data, presence: result.status } }));
      setMessage('Presence saved. It will apply when the bot is connected; it is also restored after restart.');
    } catch (error) {
      setMessage(error.message || 'Unable to update presence.');
    } finally {
      setSaving(false);
    }
  }
  const gateway = state.data?.gateway;
  const gatewayLabel = gateway?.status === 'connected' ? 'Connected'
    : gateway?.status === 'reconnecting' ? 'Reconnecting' : 'Disconnected';
  return <div className="page-stack">
    <Notice tone="muted" title="Live bot status" message="Discord API availability and the bot gateway connection are reported separately. Presence is Kirti's visible Discord status." />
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
    <section className="section-card">
      <div>
        <p className="eyebrow">DISCORD PRESENCE</p>
        <h3>Bot visibility status</h3>
        <p>Choose how Kirti appears in Discord's member list. Only the configured bot owner can save changes.</p>
      </div>
      <label className="field-label" htmlFor="kirti-presence">Presence</label>
      <select id="kirti-presence" value={selectedPresence} onChange={(event) => setSelectedPresence(event.target.value)} disabled={state.loading || saving} className="form-input">
        {PRESENCE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label} — {option.description}</option>)}
      </select>
      <button className="primary-button" disabled={state.loading || saving || !state.data || selectedPresence === state.data.presence} onClick={savePresence}>
        <Save size={15}/>{saving ? 'Saving…' : 'Save presence'}
      </button>
      {message && <p role="status" aria-live="polite">{message}</p>}
    </section>
  </div>;
}
