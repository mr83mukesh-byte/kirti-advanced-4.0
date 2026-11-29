import { Command, Search } from 'lucide-react';
import Notice from '../components/Notice.jsx';

const commands = [
  'automod', 'avatar', 'ban', 'birthday', 'botinfo', 'embed', 'fun', 'giveaway',
  'help', 'invite', 'kick', 'level', 'logging', 'ping', 'poll', 'purge', 'role',
  'say', 'security', 'server', 'serverinfo', 'slowmode', 'starboard', 'suggestion',
  'ticket', 'timeout', 'unban', 'untimeout', 'uptime', 'userid', 'userinfo',
  'warn', 'warnings', 'warnremove', 'welcome',
];

export default function Commands() {
  return <div className="page-stack">
    <Notice tone="muted" title="Command reference" message="KIRTI currently ships 35 slash command modules and 35 matching prefix command modules. Use each command's subcommands for its feature set; permissions are checked in Discord." />
    <div className="command-list">
      <div className="command-list-heading">
        <div><p className="eyebrow">AVAILABLE COMMANDS</p><h2>Bot command modules</h2></div>
        <span className="command-count">{commands.length} commands</span>
      </div>
      {commands.map((name) => <div className="command-row" key={name}>
        <span className="command-glyph"><Command size={16} /></span>
        <code>+{name}</code>
        <span className="command-scope">Discord prefix</span>
      </div>)}
      <p className="command-note"><Search size={14} /> Slash variants are registered through the existing deployment system; this dashboard does not deploy them.</p>
    </div>
  </div>;
}
