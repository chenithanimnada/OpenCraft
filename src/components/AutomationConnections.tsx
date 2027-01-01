import {useState} from "react";
import {Webhook,Plus,Trash2,ExternalLink,Send,CheckCircle2,AlertCircle,ArrowRight,Check} from "lucide-react";

export type AutomationConnection={id:string;name:string;provider:string;hookUrl:string;enabled:boolean;createdAt:string;goal?:string};
export const AUTOMATION_STORAGE_KEY="oc-automation-connections-v1";
export function readAutomationConnections():AutomationConnection[]{
  try{const value=JSON.parse(localStorage.getItem(AUTOMATION_STORAGE_KEY)||"[]");return Array.isArray(value)?value:[];}catch{return [];}
}
function safeWebhookUrl(value:string){
  try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password&&!!url.hostname;}catch{return false;}
}
const goals=[
  {id:"whatsapp",name:"WhatsApp",detail:"Send a WhatsApp message"},
  {id:"discord",name:"Discord",detail:"Send a Discord message"},
  {id:"telegram",name:"Telegram",detail:"Send a Telegram message"},
  {id:"slack",name:"Slack",detail:"Send a Slack message"},
  {id:"email",name:"Email",detail:"Send an email notification"},
  {id:"custom",name:"Something else",detail:"Connect another app or workflow"}
];
const providers=[
  {id:"zapier",name:"Zapier",url:"https://zapier.com/app/editor",hint:"Create a Zap. Choose Webhooks by Zapier as the trigger, then select Catch Hook. Copy the hook URL."},
  {id:"make",name:"Make",url:"https://www.make.com/en",hint:"Create a Scenario. Add Webhooks → Custom webhook, create the webhook, then copy its URL."},
  {id:"n8n",name:"n8n",url:"https://n8n.io",hint:"Create a workflow. Add a Webhook trigger, activate the workflow, then copy its Production URL."},
  {id:"custom",name:"Custom service",url:"",hint:"Use an HTTPS endpoint that accepts a JSON POST request. This option is for technical users."}
];
const goalName=(id:string)=>goals.find(goal=>goal.id===id)?.name??"Custom workflow";
const providerName=(id:string)=>providers.find(provider=>provider.id===id)?.name??"Webhook";

export function AutomationConnections(){
  const [items,setItems]=useState<AutomationConnection[]>(readAutomationConnections);
  const [showForm,setShowForm]=useState(false);
  const [goal,setGoal]=useState("whatsapp");
  const [provider,setProvider]=useState("zapier");
  const [name,setName]=useState("WhatsApp message");
  const [url,setUrl]=useState("");
  const [busy,setBusy]=useState("");
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const selectedProvider=providers.find(item=>item.id===provider)??providers[0];

  const persist=(next:AutomationConnection[])=>{setItems(next);localStorage.setItem(AUTOMATION_STORAGE_KEY,JSON.stringify(next));};
  const begin=(nextGoal="whatsapp")=>{
    setGoal(nextGoal);setProvider("zapier");setName(nextGoal==="custom"?"My custom workflow":goalName(nextGoal)+" message");
    setUrl("");setError("");setMessage("");setShowForm(true);
  };
  const chooseGoal=(nextGoal:string)=>{setGoal(nextGoal);setName(nextGoal==="custom"?"My custom workflow":goalName(nextGoal)+" message");};
  const add=()=>{
    setError("");setMessage("");
    if(!safeWebhookUrl(url.trim())){setError("Paste the HTTPS link supplied by your automation service.");return;}
    const connection:AutomationConnection={id:typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():String(Date.now()),name:name.trim()||goalName(goal),provider,hookUrl:url.trim(),goal,enabled:true,createdAt:new Date().toISOString()};
    persist([connection,...items]);setUrl("");setShowForm(false);setMessage("Connection saved. You can now ask the OpenCraft Agent to use it.");
  };
  const test=async(item:AutomationConnection)=>{
    setBusy(item.id);setMessage("");setError("");
    try{
      await fetch(item.hookUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify({source:"OpenCraft",event:"connection.test",timestamp:new Date().toISOString(),data:{message:"OpenCraft test message",goal:item.goal??"custom"}})});
      setMessage("Test signal sent to "+item.name+". Check your Zapier, Make or n8n history to confirm it arrived.");
    }catch(cause){setError((cause instanceof Error?cause.message:"The test request failed")+". Check the saved link and your provider's webhook setup.");}
    finally{setBusy("");}
  };
  const remove=(id:string)=>persist(items.filter(item=>item.id!==id));

  return <section className="automation-connections">
    <div className="automation-heading"><div><h2>Connect apps and automations</h2><p>No coding needed. Choose what you want to happen, then follow the guided steps.</p></div><button type="button" onClick={()=>begin()}><Plus size={14}/> Connect an app</button></div>

    <div className="automation-goal-grid">{goals.map(item=><button type="button" key={item.id} onClick={()=>begin(item.id)}><span className={"automation-goal-icon goal-"+item.id}>{item.id==="custom"?<Webhook size={16}/>:<span>{item.id==="whatsapp"?"◉":item.id==="discord"?"◈":item.id==="telegram"?"➤":item.id==="slack"?"#":"✉"}</span>}</span><b>{item.name}</b><small>{item.detail}</small><ArrowRight size={13}/></button>)}</div>

    {items.length>0&&<div className="automation-saved-section"><div className="automation-saved-heading"><b>Your connections</b><small>{items.length} saved</small></div><div className="automation-saved-list">{items.map(item=><article key={item.id}><span className="automation-webhook-icon"><Webhook size={16}/></span><div><b>{item.name}</b><small>{providerName(item.provider)} · {goalName(item.goal??"custom")}</small></div><span className="automation-connected-state"><Check size={12}/> Saved</span><button type="button" disabled={!!busy} onClick={()=>void test(item)} title="Send test signal">{busy===item.id?<span className="automation-spinner"/>:<Send size={14}/>}</button><button type="button" onClick={()=>remove(item.id)} title="Remove connection"><Trash2 size={14}/></button></article>)}</div></div>}

    {showForm&&<div className="automation-wizard" role="region" aria-label="Connect an app">
      <div className="automation-wizard-heading"><div><span>GUIDED SETUP · STEP 1 OF 3</span><h3>What do you want to connect?</h3></div><button type="button" onClick={()=>setShowForm(false)} aria-label="Close setup">×</button></div>
      <div className="automation-wizard-goals">{goals.map(item=><button type="button" className={goal===item.id?"selected":""} key={item.id} onClick={()=>chooseGoal(item.id)}>{item.name}{goal===item.id&&<Check size={13}/>}</button>)}</div>
      <div className="automation-wizard-heading next"><div><span>STEP 2 OF 3</span><h3>Choose your automation service</h3></div></div>
      <div className="automation-provider-grid">{providers.map(item=><button type="button" className={provider===item.id?"selected":""} key={item.id} onClick={()=>setProvider(item.id)}><b>{item.name}</b><small>{item.id==="zapier"?"Easiest to start":item.id==="make"?"Visual workflows":item.id==="n8n"?"Flexible and advanced":"For developers"}</small>{provider===item.id&&<Check size={13}/>}</button>)}</div>
      <div className="automation-step-instructions"><div className="automation-wizard-heading next"><div><span>STEP 3 OF 3</span><h3>Follow these steps</h3></div></div>
        <ol>
          {provider==="zapier"?<><li>Open Zapier and choose <b>Create → Zap</b>.</li><li>Add <b>Webhooks by Zapier</b> as the trigger, then choose <b>Catch Hook</b>.</li><li>Copy the webhook link Zapier gives you. Add your destination app as the next step and map the message field.</li></>:
          provider==="make"?<><li>Open Make and create a <b>Scenario</b>.</li><li>Add <b>Webhooks → Custom webhook</b> and create a new webhook.</li><li>Copy its URL. Add the app you want to send to as the next module and map the message field.</li></>:
          provider==="n8n"?<><li>Open n8n and create a <b>Workflow</b>.</li><li>Add a <b>Webhook</b> trigger and copy its Production URL.</li><li>Add the destination app node, map the message field, then activate your workflow.</li></>:
          <><li>Prepare an HTTPS address that accepts JSON using POST.</li><li>Make sure the endpoint is protected and ready to receive events from OpenCraft.</li><li>Paste the address below. This option assumes you know how to configure a webhook endpoint.</li></>}
        </ol>
        {selectedProvider.url&&<a className="automation-provider-link" href={selectedProvider.url} target="_blank" rel="noreferrer">Open {selectedProvider.name} <ExternalLink size={12}/></a>}
      </div>
      <label className="automation-friendly-field"><span>Connection name <small>Optional</small></span><input value={name} onChange={event=>setName(event.target.value)} placeholder="For example, Team WhatsApp"/></label>
      <label className="automation-friendly-field"><span>{provider==="custom"?"HTTPS endpoint":"Paste the link from "+selectedProvider.name}</span><input type="url" value={url} onChange={event=>setUrl(event.target.value)} placeholder="https://…" autoComplete="url"/></label>
      <p className="automation-wizard-security">Your link is saved in this browser on this device. Anyone who obtains a private webhook link may be able to trigger that workflow. Only paste a link from a service you trust.</p>
      {error&&<p className="automation-error"><AlertCircle size={13}/>{error}</p>}
      <div className="automation-wizard-actions"><button type="button" className="automation-cancel" onClick={()=>setShowForm(false)}>Cancel</button><button type="button" className="automation-save" onClick={add}>Save connection <ArrowRight size={13}/></button></div>
    </div>}

    {message&&<p className="automation-success"><CheckCircle2 size={13}/>{message}</p>}
    {error&&!showForm&&<p className="automation-error"><AlertCircle size={13}/>{error}</p>}
    <details className="automation-developer"><summary>Technical details (optional)</summary><p>OpenCraft sends HTTPS POST requests with a JSON payload containing source, event, timestamp and data. The Agent asks for confirmation before sending a webhook. A browser test request is a one-way signal; check the provider's own run history to confirm receipt. Permanent automation credentials are not stored by OpenCraft.</p><pre>{JSON.stringify({source:"OpenCraft",event:"agent.action",timestamp:"ISO-8601",data:{message:"Agent-provided event payload"}},null,2)}</pre></details>
  </section>;
}
