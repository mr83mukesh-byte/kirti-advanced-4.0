import { useState } from 'react';
import { Bell, LockKeyhole, LogOut, UserRound } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';

export default function Settings({ session }) {
  const [logoutState, setLogoutState] = useState({ loading: false, error: '' });
  async function handleLogout() {
    setLogoutState({ loading: true, error: '' });
    try {
      await api.logout();
      window.location.assign('/');
    } catch (error) {
      setLogoutState({ loading: false, error: error.message || 'Unable to sign out. Please try again.' });
    }
  }

  return <div className="page-stack">
    <Notice tone="muted" title="Preferences are UI-only" message="No account preferences are saved yet. This page stores no credentials in browser storage." />
    <div className="settings-list">
      <div className="settings-row"><span className="feature-icon"><UserRound size={19} /></span><span><strong>Discord account</strong><small>{session?.user?.username || 'Account details are supplied by the backend session.'}</small></span><span className="coming-soon">Read-only</span></div>
      <div className="settings-row"><span className="feature-icon"><Bell size={19} /></span><span><strong>Dashboard notifications</strong><small>Notification preferences are not connected yet.</small></span><span className="coming-soon">Planned</span></div>
      <div className="settings-row"><span className="feature-icon"><LockKeyhole size={19} /></span><span><strong>Security</strong><small>OAuth sessions and authorization are managed server-side.</small></span><span className="coming-soon">Backend-owned</span></div>
    </div>
    {logoutState.error && <Notice tone="warning" title="Sign out failed" message={logoutState.error} />}
    <section className="section-card server-prompt">
      <div className="server-prompt-icon"><LogOut size={20} /></div>
      <div><h3>Sign out of KIRTI Dashboard</h3><p>Revoke this dashboard session and clear its secure browser cookie.</p></div>
      <button className="outline-button" disabled={logoutState.loading || session?.state !== 'signed-in'} onClick={handleLogout}>{logoutState.loading ? 'Signing out…' : 'Sign out'} <LogOut size={15} /></button>
    </section>
  </div>;
}
