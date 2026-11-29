import { useEffect, useState } from 'react';
import { Save, Sparkles } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';
export default function Welcome() {
 const guildId=sessionStorage.getItem('kirti-selected-guild');
 const [data,setData]=useState(null); const [state,setState]=useState({loading:true,saving:false,error:''});
 useEffect(()=>{let active=true;if(!guildId){setState({loading:false,saving:false,error:'Choose a server first.'});return()=>{active=false;};} api.getWelcome(guildId).then(r=>{if(active){setData(r.settings);setState({loading:false,saving:false,error:''});}}).catch(e=>{if(active)setState({loading:false,saving:false,error:e.message});});return()=>{active=false;};},[guildId]);
 const change=(key,value)=>setData(old=>({...old,[key]:value}));
 async function save(){setState({loading:false,saving:true,error:''});try{const r=await api.saveWelcome(guildId,data);setData(r.settings);setState({loading:false,saving:false,error:''});}catch(e){setState({loading:false,saving:false,error:e.message});}}
 if(state.loading)return <div className="loading-card">Loading welcome settings…</div>; if(!data)return <Notice tone="warning" title="Welcome settings unavailable" message={state.error}/>;
 return <div className="page-stack"><Notice tone="muted" title="Server settings" message="Settings are saved to KIRTI SQLite. Enter Discord text channel IDs; the bot needs permission to send messages there."/><section className="section-card settings-preview"><span className="large-feature-icon"><Sparkles size={24}/></span><div><p className="eyebrow">WELCOME EXPERIENCE</p><h2>Welcome and goodbye messages</h2></div></section>
 <label className="settings-row"><span>Enable welcome messages</span><input type="checkbox" checked={data.welcomeEnabled} onChange={e=>change('welcomeEnabled',e.target.checked)}/></label>
 <label className="settings-row"><span>Welcome channel ID</span><input value={data.welcomeChannelId||''} onChange={e=>change('welcomeChannelId',e.target.value||null)} placeholder="Channel ID"/></label>
 <label className="settings-row"><span>Welcome message</span><textarea value={data.welcomeMessage} maxLength={1500} onChange={e=>change('welcomeMessage',e.target.value)}/></label>
 <label className="settings-row"><span>Use an embed for welcome messages</span><input type="checkbox" checked={data.welcomeEmbed} onChange={e=>change('welcomeEmbed',e.target.checked)}/></label>
 <label className="settings-row"><span>Enable goodbye messages</span><input type="checkbox" checked={data.goodbyeEnabled} onChange={e=>change('goodbyeEnabled',e.target.checked)}/></label>
 <label className="settings-row"><span>Goodbye channel ID</span><input value={data.goodbyeChannelId||''} onChange={e=>change('goodbyeChannelId',e.target.value||null)} placeholder="Channel ID"/></label>
 <label className="settings-row"><span>Goodbye message</span><textarea value={data.goodbyeMessage} maxLength={1500} onChange={e=>change('goodbyeMessage',e.target.value)}/></label>
 {state.error&&<Notice tone="warning" title="Could not save settings" message={state.error}/>}<button className="primary-button" disabled={state.saving} onClick={save}>{state.saving?'Saving…':'Save welcome settings'} <Save size={16}/></button></div>;
}
