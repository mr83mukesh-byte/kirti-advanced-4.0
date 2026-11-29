import { useEffect, useState } from 'react';
import { Save, ScrollText } from 'lucide-react';
import Notice from '../components/Notice.jsx';
import { api } from '../services/api.js';
export default function Logging(){
 const guildId=sessionStorage.getItem('kirti-selected-guild'); const [data,setData]=useState(null); const [state,setState]=useState({loading:true,saving:false,error:''});
 useEffect(()=>{let active=true;if(!guildId){setState({loading:false,saving:false,error:'Choose a server first.'});return()=>{active=false;};}api.getLogging(guildId).then(r=>{if(active){setData(r);setState({loading:false,saving:false,error:''});}}).catch(e=>{if(active)setState({loading:false,saving:false,error:e.message});});return()=>{active=false;};},[guildId]);
 async function save(){setState({loading:false,saving:true,error:''});try{const r=await api.saveLogging(guildId,{channelId:data.channelId||null,events:Object.fromEntries(data.events.map(x=>[x.type,x.enabled]))});setData(r);setState({loading:false,saving:false,error:''});}catch(e){setState({loading:false,saving:false,error:e.message});}}
 if(state.loading)return <div className="loading-card">Loading logging settings…</div>;if(!data)return <Notice tone="warning" title="Logging settings unavailable" message={state.error}/>;
 return <div className="page-stack"><Notice tone="muted" title="Audit logging" message="Saved to KIRTI SQLite. The bot needs View Channel, Send Messages, and Embed Links permissions in the configured channel."/><section className="section-card settings-preview"><span className="large-feature-icon"><ScrollText size={24}/></span><div><p className="eyebrow">AUDIT VISIBILITY</p><h2>Server event logging</h2></div></section>
 <label className="settings-row"><span>Logging channel ID</span><input value={data.channelId||''} onChange={e=>setData(old=>({...old,channelId:e.target.value}))} placeholder="Discord channel ID"/></label>
 <div className="settings-list">{data.events.map(event=><label className="settings-row" key={event.type}><span><strong>{event.label}</strong><small>{event.type}</small></span><input type="checkbox" checked={event.enabled} onChange={e=>setData(old=>({...old,events:old.events.map(x=>x.type===event.type?{...x,enabled:e.target.checked}:x)}))}/></label>)}</div>
 {state.error&&<Notice tone="warning" title="Could not save settings" message={state.error}/>}<button className="primary-button" disabled={state.saving} onClick={save}>{state.saving?'Saving…':'Save logging settings'} <Save size={16}/></button></div>;
}
