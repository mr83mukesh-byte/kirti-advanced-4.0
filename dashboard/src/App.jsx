import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Check, ChevronDown, Menu, ShieldCheck, X } from 'lucide-react';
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
import NotFound from './pages/NotFound.jsx';
import { api } from './services/api.js';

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

function getRouteFromLocation() {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!path) return 'overview';
  return Object.hasOwn(ROUTES, path) ? path : null;
}

export default function App() {
  const [page, setPage] = useState(getRouteFromLocation);
  const [session, setSession] = useState({ state: 'loading', user: null, error: '' });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handlePopState = () => {
      setPage(getRouteFromLocation());
      setMobileOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let active = true;
    api.getSession().then((data) => {
      if (!active) return;
      const user = data?.authenticated === false ? null : data?.user;
      if (data?.authenticated === false || !user) {
        setSession({ state: 'signed-out', user: null, error: 'Sign in with Discord to access the dashboard.' });
      } else {
        setSession({ state: 'signed-in', user, error: '' });
      }
    }).catch((error) => {
      if (!active) return;
      if (error.status === 401 || error.kind === 'unauthenticated') {
        setSession({ state: 'signed-out', user: null, error: error.message });
      } else {
        setSession({ state: 'backend-error', user: null, error: error.message });
      }
    });
    return () => { active = false; };
  }, []);

  const navigate = (nextPage) => {
    if (!Object.hasOwn(ROUTES, nextPage)) return;
    const nextPath = nextPage === 'overview' ? '/' : `/${nextPage}`;
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    setPage(nextPage);
    setMobileOpen(false);
  };

  const notFound = page === null;
  const pageInfo = notFound
    ? { title: 'Page not found', subtitle: 'The requested dashboard page does not exist.', component: NotFound }
    : ROUTES[page];
  const Page = pageInfo.component;
  const signedInName = session.user?.username ?? session.user?.global_name ?? 'Discord account';

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <Sidebar activePage={page ?? 'overview'} onNavigate={navigate} mobileOpen={mobileOpen} />
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageInfo.title}</strong></div>
          <div className="topbar-actions">
            <span className={`connection-pill ${session.state === 'signed-in' ? 'is-online' : ''}`}><span className="status-dot" />{session.state === 'signed-in' ? 'Connected' : session.state === 'backend-error' ? 'Backend error' : 'Backend pending'}</span>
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
          {session.state === 'backend-error' && <Notice tone="warning" title="Dashboard backend unavailable" message={session.error} />}
          {session.state === 'signed-in' && <div className="signed-in-note"><Check size={14} /> Signed in as {signedInName}. Server access must still be verified by the backend.</div>}
          <Page session={session} onNavigate={navigate} />
          <footer className="footer"><span><Activity size={14} /> KIRTI Dashboard</span><span>Secure by design <span className="footer-dot">·</span> Backend-verified access</span></footer>
        </div>
      </main>
      {mobileOpen && <button className="mobile-close icon-button" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button>}
    </div>
  );
}
