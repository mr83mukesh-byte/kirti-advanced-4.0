import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Check, ChevronDown, Command, Menu, ShieldCheck, X } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import PageHeader from './components/PageHeader.jsx';
import Notice from './components/Notice.jsx';
import Overview from './pages/Overview.jsx';
import Servers from './pages/Servers.jsx';
import Moderation from './pages/Moderation.jsx';
import AutoMod from './pages/AutoMod.jsx';
import Welcome from './pages/Welcome.jsx';
import Logging from './pages/Logging.jsx';
import Commands from './pages/Commands.jsx';
import BotStatus from './pages/BotStatus.jsx';
import Settings from './pages/Settings.jsx';
import { api, ApiError } from './services/api.js';

const ROUTES = {
  overview: { title: 'Overview', subtitle: 'A clear view of your server and KIRTI.', component: Overview },
  servers: { title: 'Select a server', subtitle: 'Choose a server you administer to continue.', component: Servers },
  moderation: { title: 'Moderation', subtitle: 'Review moderation tools and configuration.', component: Moderation },
  automod: { title: 'AutoMod', subtitle: 'Manage Discord native AutoMod rules.', component: AutoMod },
  welcome: { title: 'Welcome settings', subtitle: 'Configure how new members are welcomed.', component: Welcome },
  logging: { title: 'Logging settings', subtitle: 'Choose which moderation events are recorded.', component: Logging },
  commands: { title: 'Commands', subtitle: 'Review available KIRTI commands.', component: Commands },
  status: { title: 'Bot status', subtitle: 'Live status requires a connected KIRTI backend.', component: BotStatus },
  settings: { title: 'Dashboard settings', subtitle: 'Manage your dashboard preferences.', component: Settings },
};

export default function App() {
  const [page, setPage] = useState('overview');
  const [session, setSession] = useState({ state: 'loading', user: null, error: '' });
  const [mobileOpen, setMobileOpen] = useState(false);
  const pageInfo = ROUTES[page] ?? ROUTES.overview;
  const Page = pageInfo.component;

  useEffect(() => {
    let active = true;
    api.getSession().then((data) => {
      if (active) setSession({ state: 'signed-in', user: data?.user ?? null, error: '' });
    }).catch((error) => {
      if (active) setSession({ state: 'signed-out', user: null, error: error.message });
    });
    return () => { active = false; };
  }, []);

  const navigate = (nextPage) => {
    setPage(nextPage);
    setMobileOpen(false);
  };
  const signedInName = session.user?.username ?? session.user?.global_name ?? 'Discord account';

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <Sidebar activePage={page} onNavigate={navigate} mobileOpen={mobileOpen} />
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageInfo.title}</strong></div>
          <div className="topbar-actions">
            <span className={`connection-pill ${session.state === 'signed-in' ? 'is-online' : ''}`}><span className="status-dot" />{session.state === 'signed-in' ? 'Connected' : 'Backend pending'}</span>
            <button className="account-button" onClick={() => session.state === 'signed-in' ? navigate('settings') : api.beginDiscordLogin()}>
              <span className="avatar">{session.state === 'signed-in' ? signedInName.slice(0, 1).toUpperCase() : 'K'}</span>
              <span className="account-label">{session.state === 'signed-in' ? signedInName : 'Sign in'}</span>
              <ChevronDown size={15} />
            </button>
          </div>
        </header>

        <div className="content-wrap">
          <PageHeader title={pageInfo.title} subtitle={pageInfo.subtitle} />
          {session.state === 'signed-out' && <Notice tone="muted" icon={<ShieldCheck size={17} />} title="Secure Discord sign-in" message={session.error} action={<button className="text-action" onClick={() => api.beginDiscordLogin()}>Continue with Discord <ArrowUpRight size={14} /></button>} />}
          {session.state === 'signed-in' && <div className="signed-in-note"><Check size={14} /> Signed in as {signedInName}. Server access must still be verified by the backend.</div>}
          <Page session={session} onNavigate={navigate} />
          <footer className="footer"><span><Activity size={14} /> KIRTI Dashboard</span><span>Secure by design <span className="footer-dot">·</span> Backend-verified access</span></footer>
        </div>
      </main>
      {mobileOpen && <button className="mobile-close icon-button" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button>}
    </div>
  );
}
