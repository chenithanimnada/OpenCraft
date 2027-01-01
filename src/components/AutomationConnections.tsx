import {useState} from "react";
import {Webhook,Plus,Trash2,ExternalLink,Send,CheckCircle2,AlertCircle} from "lucide-react";

export type AutomationConnection={id:string;name:string;provider:string;hookUrl:string;enabled:boolean;createdAt:string};
export const AUTOMATION_STORAGE_KEY="oc-automation-connections-v1";
export function readAutomationConnections():AutomationConnection[]{
 try{const value=JSON.parse(localStorage.getItem(AUTOMATION_STORAGE_KEY)||"[]");return Array.isArray(value)?value:[];}catch{return [];}
}
function safeWebhookUrl(value:string){try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!!u.hostname;}catch{return false;}}
const presets=[
 {id:"zapier",name:"Zapier",hint:"Create a Zap with Webhooks by Zapier → Catch Hook, then paste its URL."},
 {id:"make",name:"Make",hint:"Create a Custom webhook trigger and paste the generated URL."},
 {id:"n8n",name:"n8n",hint:"Create a Webhook node and use its production URL."},
 {id:"whatsapp",name:"WhatsApp via Zapier",hint:"Use a Zapier Catch Hook trigger, then add WhatsApp Business Cloud as an action."},
 {id:"slack",name:"Slack via automation",hint:"Forward events through Zapier, Make or n8n to Slack."},
 {id:"discord",name:"Discord via automation",hint:"Forward events through an automation workflow to Discord."},
 {id:"telegram",name:"Telegram via automation",hint:"Forward events through an automation workflow to your Telegram bot."},
 {id:"custom",name:"Custom webhook",hint:"Any HTTPS endpoint that accepts JSON POST requests."}
];
export function AutomationConnections(){
 const [items,setItems]=useState<AutomationConnection[]>(readAutomationConnections);
 const [provider,setProvider]=useState("zapier"),[name,setName]=useState("Zapier workflow"),[url,setUrl]=useState(""),[showForm,setShowForm]=useState(false),[busy,setBusy]=useState(""),[message,setMessage]=useState(""),[error,setError]=useState("");
 const save=(next:AutomationConnection[])=>{setItems(next);localStorage.setItem(AUTOMATION_STORAGE_KEY,JSON.stringify(next));};
 const add=()=>{setError("");setMessage("");if(!safeWebhookUrl(url.trim())){setError("Enter a valid HTTPS webhook URL.");return;}const preset=presets.find(p=>p.id===provider)!;save([{id:crypto.randomUUID(),name:name.trim()||preset.name,provider,hookUrl:url.trim(),enabled:true,createdAt:new Date().toISOString()},...items]);setUrl("");setShowForm(false);};
 const test=async(item:AutomationConnection)=>{setBusy(item.id);setMessage("");setError("");try{const response=await fetch(item.hookUrl,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({source:"OpenCraft",event:"connection.test",timestamp:new Date().toISOString(),data:{message:"OpenCraft webhook test"}})});if(!response.ok)throw new Error("Webhook returned HTTP "+response.status);setMessage("Test event sent to "+item.name+". Check your automation history.");}catch(cause){setError((cause instanceof Error?cause.message:"Request failed")+" — destination may block browser CORS. Use a server-side relay if needed.");}finally{setBusy("");}};
 const preset=presets.find(p=>p.id===provider)!;
 return <section className="automation-connections">
  <div className="automation-heading"><div><h2>Automations &amp; services</h2><p>Connect Zapier, Make, n8n, WhatsApp workflows and HTTPS webhooks.</p></div><button type="button" onClick={()=>setShowForm(v=>!v)}><Plus size={14}/> Add connection</button></div>
  <div className="automation-shortcuts">{["zapier","make","n8n","whatsapp"].map(id=>{const p=presets.find(x=>x.id===id)!;return <button type="button" key={id} onClick={()=>{setProvider(id);setName(p.name);setShowForm(true);}}><Webhook size={15}/><span>{p.name}</span><small>Set up</small></button>;})}</div>
  {items.length>0&&<div className="automation-saved-list">{items.map(item=><article key={item.id}><span className="automation-webhook-icon"><Webhook size={16}/></span><div><b>{item.name}</b><small>{presets.find(p=>p.id===item.provider)?.name||"Webhook"} · {new URL(item.hookUrl).hostname}</small></div><button type="button" disabled={!!busy} onClick={()=>void test(item)} title="Send test event">{busy===item.id?<span className="automation-spinner"/>:<Send size={14}/>}</button><button type="button" onClick={()=>save(items.filter(x=>x.id!==item.id))} title="Remove connection"><Trash2 size={14}/></button></article>)}</div>}
  {showForm&&<div className="automation-form">
   <label>Service<select value={provider} onChange={e=>{setProvider(e.target.value);setName(presets.find(p=>p.id===e.target.value)?.name||"");}}>{presets.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
   <p>{preset.hint}</p>
   <label>Connection name<input value={name} onChange={e=>setName(e.target.value)} placeholder="My workflow"/></label>
   <label>Webhook URL<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://hooks.zapier.com/hooks/catch/…"/></label>
   {error&&<p className="automation-error"><AlertCircle size={13}/>{error}</p>}
   <div><button type="button" className="automation-cancel" onClick={()=>setShowForm(false)}>Cancel</button><button type="button" className="automation-save" onClick={add}>Save connection</button></div>
  </div>}
  {message&&<p className="automation-success"><CheckCircle2 size={13}/>{message}</p>}
  <details className="automation-developer"><summary>Developer setup · events and payload</summary><p>OpenCraft sends JSON POST requests. Configure a Zapier Catch Hook, Make Custom Webhook or n8n Webhook as the trigger, then map fields to WhatsApp Business Cloud, Slack, email, Discord, Telegram or other actions.</p><pre>{JSON.stringify({source:"OpenCraft",event:"agent.action",timestamp:"ISO-8601",data:{message:"Agent-provided event payload"}},null,2)}</pre><p>Webhook URLs are stored on this device. Anyone with a secret hook URL may be able to trigger its workflow. Use HTTPS and restrict access in your automation provider. Browser CORS restrictions may require a server-side relay.</p><a href="https://zapier.com/apps/webhook/integrations" target="_blank" rel="noreferrer">Zapier Webhooks <ExternalLink size={12}/></a> <a href="https://www.make.com/en/integrations/webhook" target="_blank" rel="noreferrer">Make webhooks <ExternalLink size={12}/></a> <a href="https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/" target="_blank" rel="noreferrer">n8n Webhook <ExternalLink size={12}/></a></details>
 </section>;
}
