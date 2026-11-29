import { useEffect, useState } from 'react';
import { AlertTriangle, Ban, Clock3, RefreshCw, Shield, Trash2, UserRoundX, Gauge } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

const ACTIONS = [
  { id: 'ban', label: 'Ban member', icon: Ban, description: 'Permanently ban a current server member.' },
  { id: 'kick', label: 'Kick member', icon: UserRoundX, description: 'Remove a current server member.' },
  { id: 'timeout', label: 'Timeout member', icon: Clock3, description: 'Temporarily prevent a member from chatting.' },
  { id: 'purge', label: 'Purge messages', icon: Trash2, description: 'Delete recent messages in a channel (messages older than 14 days are skipped).' },
  { id: 'slowmode', label: 'Set slowmode', icon: Gauge, description: 'Set the channel message cooldown; use 0 to disable.' },
];

export default function Moderation() {
  const guildId = sessionStorage.getItem('kirti-selected-guild');
  const [data, setData] = useState(null);
  const [action, setAction] = useState('ban');
  const [userId, setUserId] = useState('');
  const [channelId, setChannelId] = useState('');
  const [duration, setDuration] = useState('10m');
  const [amount, setAmount] = useState('10');
  const [seconds, setSeconds] = useState('5');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    if (!guildId) { setError('Choose a server first.'); return; }
    setError('');
    try { setData(await api.getModeration(guildId)); }
    catch (e) { setError(e.message); }
  }

  useEffect(() => { let active = true; if (!guildId) { setError('Choose a server first.'); return () => { active = false; }; } api.getModeration(guildId).then(r => { if (active) { setData(r); setError(''); } }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, [guildId]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!data?.permissions?.[action]) { setError('Your Discord account does not have the required permission for this action.'); return; }
    const label = ACTIONS.find(x => x.id === action)?.label || action;
    if (!window.confirm(`Confirm ${label.toLowerCase()} in ${data.server.name}? This action will affect the live Discord server.`)) return;
    const payload = { reason: reason.trim() };
    if (['ban', 'kick', 'timeout'].includes(action)) payload.userId = userId.trim();
    if (action === 'timeout') payload.duration = duration.trim();
    if (['purge', 'slowmode'].includes(action)) payload.channelId = channelId.trim();
    if (action === 'purge') payload.amount = Number(amount);
    if (action === 'slowmode') payload.seconds = Number(seconds);
    setBusy(true);
    try {
      const result = await api.runModeration(guildId, action, payload);
      setNotice(result?.message || 'Moderation action completed.');
      if (['ban', 'kick', 'timeout'].includes(action)) setUserId('');
      setReason('');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const selected = ACTIONS.find(x => x.id === action);
  const Icon = selected?.icon || Shield;
  return <div className="page-stack">
    <Notice tone="warning" title="Live server actions" message="These controls change the selected Discord server immediately. Every request is rechecked by the backend for your Discord permission, KIRTI permissions, target membership, and role hierarchy. Confirm each action before it runs." />
    {error && <Notice tone="warning" title="Moderation request failed" message={error} />}
    {notice && <Notice tone="info" title="Action result" message={notice} />}
    {!data && !error && <div className="loading-card"><RefreshCw className="spin" size={18}/> Checking moderator permissions…</div>}
    {data && <>
      <section className="section-card">
        <p className="eyebrow">SELECTED SERVER</p>
        <h2>{data.server.name}</h2>
        <p>Moderator permissions are read from your current Discord roles.</p>
        <button className="subtle-link" type="button" onClick={load}><RefreshCw size={15}/> Refresh permissions</button>
      </section>
      <section className="section-card">
        <div className="section-title-row"><div><p className="eyebrow">ACTION PANEL</p><h2>Run moderation action</h2></div><Icon size={22}/></div>
        <form className="page-stack" onSubmit={submit}>
          <label>Action
            <select value={action} onChange={e => { setAction(e.target.value); setError(''); setNotice(''); }}>
              {ACTIONS.map(item => <option key={item.id} value={item.id}>{item.label}{data.permissions?.[item.id] ? '' : ' — no permission'}</option>)}
            </select>
          </label>
          <p className="field-hint">{selected?.description}</p>
          {['ban', 'kick', 'timeout'].includes(action) && <label>Member ID<input value={userId} onChange={e => setUserId(e.target.value)} placeholder="17–20 digit Discord user ID" pattern="[0-9]{17,20}" required/></label>}
          {action === 'timeout' && <label>Duration<input value={duration} onChange={e => setDuration(e.target.value)} placeholder="10m, 2h, 1d" pattern="[0-9]{1,5}[smhdSMHD]" maxLength={8} required/><small>Between 1 second and 28 days.</small></label>}
          {['purge', 'slowmode'].includes(action) && <label>Channel ID<input value={channelId} onChange={e => setChannelId(e.target.value)} placeholder="17–20 digit Discord channel ID" pattern="[0-9]{17,20}" required/></label>}
          {action === 'purge' && <label>Messages to delete<input type="number" min="1" max="100" value={amount} onChange={e => setAmount(e.target.value)} required/></label>}
          {action === 'slowmode' && <label>Slowmode seconds<input type="number" min="0" max="21600" value={seconds} onChange={e => setSeconds(e.target.value)} required/><small>0 disables slowmode; maximum 21,600 seconds.</small></label>}
          <label>Reason (optional, max 500 characters)<textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} rows={3} placeholder="Enter a moderation reason"/></label>
          {!data.permissions?.[action] && <Notice tone="warning" title="Permission missing" message="Your current Discord roles do not grant the permission required for this action. The backend will reject it too."/>}
          <button className="primary-button" type="submit" disabled={busy || !data.permissions?.[action]}>{busy ? 'Executing…' : `Confirm and run ${selected?.label.toLowerCase()}`} <Shield size={16}/></button>
        </form>
      </section>
      <section className="section-card">
        <p className="eyebrow">PERMISSION CHECKLIST</p>
        <div className="settings-list">{ACTIONS.map(item => <div className="settings-row" key={item.id}><span><strong>{item.label}</strong><small>{item.id}</small></span><span className={data.permissions?.[item.id] ? 'status-pill status-online' : 'status-pill'}>{data.permissions?.[item.id] ? 'Allowed' : 'No permission'}</span></div>)}</div>
        <p className="field-hint"><AlertTriangle size={14}/> Discord role hierarchy can still block an action even when the permission is allowed.</p>
      </section>
    </>}
  </div>;
}
