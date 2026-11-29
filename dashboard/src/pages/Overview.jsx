import { useEffect, useState } from 'react';
import { ArrowRight, Bot, ChevronRight, CircleCheck, Command, Server, ShieldCheck, Sparkles, RefreshCw } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

const cards = [
  { title: 'Moderation', detail: 'Review the moderation toolkit.', icon: ShieldCheck, page: 'moderation', color: 'violet' },
  { title: 'AutoMod', detail: 'Native Discord rule management.', icon: Sparkles, page: 'automod', color: 'blue' },
  { title: 'Commands', detail: 'Explore available bot commands.', icon: Command, page: 'commands', color: 'mint' },
  { title: 'Bot status', detail: 'Live availability from the backend.', icon: Bot, page: 'status', color: 'amber' },
];

export default function Overview({ session, onNavigate }) {
  const [overview, setOverview] = useState({ loading: false, data: null, error: '' });
  const selectedGuildId = sessionStorage.getItem('kirti-selected-guild');

  useEffect(() => {
    let active = true;
    if (!selectedGuildId || session?.state !== 'signed-in') {
      setOverview({ loading: false, data: null, error: '' });
      return () => { active = false; };
    }
    setOverview({ loading: true, data: null, error: '' });
    api.getOverview(selectedGuildId).then((data) => {
      if (active) setOverview({ loading: false, data, error: '' });
    }).catch((error) => {
      if (active) setOverview({ loading: false, data: null, error: error.message });
    });
    return () => { active = false; };
  }, [selectedGuildId, session?.state]);

  return <div className="page-stack">
    {selectedGuildId && <section className="section-card server-prompt">
      <div className="server-prompt-icon"><Server size={20} /></div>
      <div><h3>{overview.loading ? 'Loading selected server…' : overview.data?.server?.name || 'Selected server'}</h3>
        <p>{overview.loading ? 'Verifying your access and loading live server information.' : overview.data ? `${overview.data.server.memberCount ?? 'Member count unavailable'} members · KIRTI bot access confirmed` : overview.error || 'Server details are not available yet.'}</p>
      </div>
      <button className="outline-button" onClick={() => onNavigate('servers')}>Switch server <ArrowRight size={15} /></button>
    </section>}
    {overview.loading && <div className="loading-card"><RefreshCw className="spin" size={18} /> Loading live server overview…</div>}
    {overview.error && <Notice tone="warning" title="Could not load this server" message={overview.error} />}
    {overview.data && <div className="signed-in-note"><CircleCheck size={14} /> Server authorization verified by the KIRTI backend.</div>}
    <section className="hero-panel">
      <div className="hero-copy"><span className="hero-kicker"><span className="sparkle-dot" /> YOUR SERVER, IN SYNC</span><h2>Make your community<br /><span>feel at home.</span></h2><p>A focused control center for KIRTI moderation, server settings, and bot health.</p><button className="primary-button" onClick={() => session.state === 'signed-in' ? onNavigate('servers') : api.beginDiscordLogin()}>{session.state === 'signed-in' ? 'Choose a server' : 'Connect with Discord'} <ArrowRight size={16} /></button></div>
      <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="hero-glow" /><div className="hero-bot"><img src="/brand-mark.svg" alt="" /></div><div className="float-card float-card-top"><span className="float-icon purple"><ShieldCheck size={15} /></span><span><strong>Safer spaces</strong><small>Built with care</small></span><CircleCheck size={15} className="float-check" /></div><div className="float-card float-card-bottom"><span className="float-icon green"><Bot size={15} /></span><span><strong>Discord native</strong><small>Connected tools</small></span><span className="pulse-dot" /></div></div>
    </section>
    <div className="section-title-row"><div><p className="eyebrow">YOUR CONTROL CENTER</p><h2>Quick access</h2></div><button className="subtle-link" onClick={() => onNavigate('servers')}>Select a server <ChevronRight size={15} /></button></div>
    <div className="quick-grid">{cards.map(({ title, detail, icon: Icon, page, color }) => <button className="quick-card" key={title} onClick={() => onNavigate(page)}><span className={`quick-icon ${color}`}><Icon size={19} /></span><span className="quick-card-copy"><strong>{title}</strong><small>{detail}</small></span><ArrowRight size={16} className="quick-arrow" /></button>)}</div>
    <section className="section-card server-prompt"><div className="server-prompt-icon"><Server size={20} /></div><div><h3>Start with a server</h3><p>Choose a server where you have administration permissions. The backend verifies your Discord access before showing server data.</p></div><button className="outline-button" onClick={() => onNavigate('servers')}>Browse servers <ArrowRight size={15} /></button></section>
    {!overview.data && <Notice tone="muted" title="Some dashboard modules are still pending" message="Live server overview, AutoMod, welcome/goodbye settings, logging preferences, moderation access checks, and Discord API status are connected. Dashboard moderation actions require the matching Discord permissions and bot role hierarchy." />}
  </div>;
}
