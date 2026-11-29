import { Command, Search } from 'lucide-react';
import Notice from '../components/Notice.jsx';
const commands = [
  'automod', 'avatar', 'ban', 'botinfo', 'embed', 'help', 'invite',
  'kick', 'logging', 'ping', 'poll', 'purge', 'role', 'say',
  'serverinfo', 'slowmode', 'timeout', 'unban', 'untimeout', 'uptime',
  'userid', 'userinfo', 'warn', 'warnings', 'warnremove', 'welcome',
];
export default function Commands() { return <div className="page-stack"><Notice tone="muted" title="Static command reference" message="This reference reflects shipped command names; command execution and permission checks happen in Discord, not from this page." /><div className="command-list"><div className="command-list-heading"><div><p className="eyebrow">AVAILABLE COMMANDS</p><h2>Moderation toolkit</h2></div><span className="command-count">{commands.length} commands</span></div>{commands.map((name) => <div className="command-row" key={name}><span className="command-glyph"><Command size={16} /></span><code>+{name}</code><span className="command-scope">Discord prefix</span></div>)}<p className="command-note"><Search size={14} /> Slash command variants are registered through the existing deployment system; dashboard does not deploy them.</p></div></div>; }
