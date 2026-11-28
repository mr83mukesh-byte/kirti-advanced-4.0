import { ArrowRight, Bot, ChevronRight, CircleCheck, Command, Server, ShieldCheck, Sparkles } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

const cards = [
  { title: 'Moderation', detail: 'Review the moderation toolkit.', icon: ShieldCheck, page: 'moderation', color: 'violet' },
  { title: 'AutoMod', detail: 'Native Discord rule management.', icon: Sparkles, page: 'automod', color: 'blue' },
  { title: 'Commands', detail: 'Explore available bot commands.', icon: Command, page: 'commands', color: 'mint' },
  { title: 'Bot status', detail: 'Live availability from the backend.', icon: Bot, page: 'status', color: 'amber' },
];

export default function Overview({ session, onNavigate }) {
  return <div className="page-stack">
    <section className="hero-panel">
      <div className="hero-copy"><span className="hero-kicker"><span className="sparkle-dot" /> YOUR SERVER, IN SYNC</span><h2>Make your community<br /><span>feel at home.</span></h2><p>A focused control center for KIRTI moderation, server settings, and bot health.</p><button className="primary-button" onClick={() => session.state === 'signed-in' ? onNavigate('servers') : api.beginDiscordLogin()}>{session.state === 'signed-in' ? 'Choose a server' : 'Connect with Discord'} <ArrowRight size={16} /></button></div>
      <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="hero-glow" /><div className="hero-bot"><img src="/brand-mark.svg" alt="" /></div><div className="float-card float-card-top"><span className="float-icon purple"><ShieldCheck size={15} /></span><span><strong>Safer spaces</strong><small>Built with care</small></span><CircleCheck size={15} className="float-check" /></div><div className="float-card float-card-bottom"><span className="float-icon green"><Bot size={15} /></span><span><strong>Discord native</strong><small>Connected tools</small></span><span className="pulse-dot" /></div></div>
    </section>

    <div className="section-title-row"><div><p className="eyebrow">YOUR CONTROL CENTER</p><h2>Quick access</h2></div><button className="subtle-link" onClick={() => onNavigate('servers')}>Select a server <ChevronRight size={15} /></button></div>
    <div className="quick-grid">{cards.map(({ title, detail, icon: Icon, page, color }) => <button className="quick-card" key={title} onClick={() => onNavigate(page)}><span className={`quick-icon ${color}`}><Icon size={19} /></span><span className="quick-card-copy"><strong>{title}</strong><small>{detail}</small></span><ArrowRight size={16} className="quick-arrow" /></button>)}</div>

    <section className="section-card server-prompt"><div className="server-prompt-icon"><Server size={20} /></div><div><h3>Start with a server</h3><p>Choose a server where you have administration permissions. The backend must verify your Discord access before showing server data.</p></div><button className="outline-button" onClick={() => onNavigate('servers')}>Browse servers <ArrowRight size={15} /></button></section>
    <Notice tone="muted" title="Live data is not connected yet" message="Dashboard metrics and bot health will appear only after a secure KIRTI backend is configured. No sample statistics are shown." />
  </div>;
}
