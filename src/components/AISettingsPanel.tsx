import {useState} from "react";
import {AlertCircle,CheckCircle2,KeyRound,LoaderCircle,Mic,RefreshCw,Save,Settings2,Volume2} from "lucide-react";

const DEFAULT_URL="https://integrate.api.nvidia.com/v1";
const BRAIN_KEY="oc-agent-api-key",BRAIN_MODEL="oc-agent-model",BRAIN_BASE="oc-agent-base-url",BRAIN_REMEMBER="oc-agent-remember";
const TTS_KEY="oc-ai-tts-api-key",TTS_REMEMBER="oc-ai-tts-remember",TTS_PROJECT="oc-ai-tts-project",TTS_LOCATION="oc-ai-tts-location",TTS_MODEL="oc-ai-tts-model",TTS_VOICE="oc-ai-tts-voice",TTS_STYLE="oc-ai-tts-style",TTS_ENGINE="oc-ai-tts-engine",AUTO_SPEAK="oc-ai-auto-speak";
function readStoredKey(key:string){try{return sessionStorage.getItem(key)||localStorage.getItem(key)||"";}catch{return "";}}
function readText(key:string,fallback=""){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
function storeKey(key:string,value:string,remember:boolean){if(value){const target=remember?localStorage:sessionStorage;target.setItem(key,value);if(remember)sessionStorage.removeItem(key);else localStorage.removeItem(key);}else{sessionStorage.removeItem(key);localStorage.removeItem(key);}}
function pcmToWav(pcm:Uint8Array,sampleRate=24000){
 const buffer=new ArrayBuffer(44);const view=new DataView(buffer);
 const write=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));};
 write(0,"RIFF");view.setUint32(4,36+pcm.byteLength,true);write(8,"WAVE");write(12,"fmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);write(36,"data");view.setUint32(40,pcm.byteLength,true);
 const data=pcm.buffer.slice(pcm.byteOffset,pcm.byteOffset+pcm.byteLength) as ArrayBuffer;
 return new Blob([buffer,data],{type:"audio/wav"});
}

export function AISettingsPanel(){
 const [brainKey,setBrainKey]=useState(readStoredKey(BRAIN_KEY));
 const [brainRemember,setBrainRemember]=useState(()=>readText(BRAIN_REMEMBER)==="true"&&!!readStoredKey(BRAIN_KEY));
 const [brainEndpoint,setBrainEndpoint]=useState(()=>readText(BRAIN_BASE,DEFAULT_URL));
 const [brainModel,setBrainModel]=useState(()=>readText(BRAIN_MODEL));
 const [modelList,setModelList]=useState<string[]>([]);
 const [testingBrain,setTestingBrain]=useState(false);
 const [brainStatus,setBrainStatus]=useState("");
 const [brainError,setBrainError]=useState("");
 const [ttsEngine,setTtsEngine]=useState(()=>{const value=readText(TTS_ENGINE,"browser");return value==="google-cloud"?"vertex-ai":value;});
 const [autoSpeak,setAutoSpeak]=useState(()=>readText(AUTO_SPEAK)==="true");
 const [ttsKey,setTtsKey]=useState(()=>readStoredKey(TTS_KEY));
 const [ttsRemember,setTtsRemember]=useState(()=>readText(TTS_REMEMBER)==="true"&&!!readStoredKey(TTS_KEY));
 const [ttsProject,setTtsProject]=useState(()=>readText(TTS_PROJECT));
 const [ttsLocation,setTtsLocation]=useState(()=>readText(TTS_LOCATION,"global"));
 const [ttsModel,setTtsModel]=useState(()=>readText(TTS_MODEL,"gemini-3.8-flash-lite-tts"));
 const [ttsVoice,setTtsVoice]=useState(()=>readText(TTS_VOICE,"Kore"));
 const [ttsStyle,setTtsStyle]=useState(()=>readText(TTS_STYLE,""));
 const [sharedBrainKey,setSharedBrainKey]=useState(()=>readText("oc-ai-tts-share-brain-key")==="true");
 const [ttsStatus,setTtsStatus]=useState("");
 const [testingTts,setTestingTts]=useState(false);
 const liveStatus="Live dialogue requires a Google Cloud OAuth/ADC session. A standard Gemini API key or NVIDIA key cannot authenticate the bidirectional Live WebSocket.";
 const [saving,setSaving]=useState(false);
 const normalizedEndpoint=brainEndpoint.trim().replace(/\/+$/,"");
 const canShareBrainKey=/generativelanguage\.googleapis\.com/i.test(normalizedEndpoint)&&/\/openai(?:\/|$)/i.test(normalizedEndpoint);
 const save=()=>{
  try{
   storeKey(BRAIN_KEY,brainKey.trim(),brainRemember);
   localStorage.setItem(BRAIN_BASE,normalizedEndpoint||DEFAULT_URL);localStorage.setItem(BRAIN_MODEL,brainModel.trim());localStorage.setItem(BRAIN_REMEMBER,brainRemember?"true":"false");
   storeKey(TTS_KEY,ttsKey.trim(),ttsRemember);localStorage.setItem(TTS_REMEMBER,ttsRemember?"true":"false");
   localStorage.setItem(TTS_PROJECT,ttsProject.trim());localStorage.setItem(TTS_LOCATION,ttsLocation);localStorage.setItem(TTS_MODEL,ttsModel);localStorage.setItem(TTS_VOICE,ttsVoice);localStorage.setItem(TTS_STYLE,ttsStyle.trim());localStorage.setItem(TTS_ENGINE,ttsEngine);localStorage.setItem(AUTO_SPEAK,autoSpeak?"true":"false");localStorage.setItem("oc-ai-tts-share-brain-key",ttsEngine==="gemini-api"&&sharedBrainKey&&canShareBrainKey?"true":"false");
   setSaving(true);setBrainError("");setTtsStatus("AI configuration saved on this device.");setBrainStatus("Saved");window.setTimeout(()=>setSaving(false),450);
  }catch{setSaving(false);setBrainError("Could not save AI settings. Check browser storage permissions.");}
 };
 const testBrain=async()=>{
  if(!brainKey.trim()){setBrainError("Add the Brain API key first.");return;}
  setTestingBrain(true);setBrainError("");setBrainStatus("");
  try{
   const response=await fetch("/api/agent/models",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+brainKey.trim()},body:JSON.stringify({endpoint:normalizedEndpoint||DEFAULT_URL})});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload?.error?.message||(typeof payload?.error==="string"?payload.error:"")||payload?.message||("Connection test returned HTTP "+response.status));
   const raw=Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.models)?payload.models:[];
   const list=raw.map((item:any)=>String(item?.id||item?.name||"")).filter(Boolean);setModelList(list);if(!brainModel.trim()&&list.length)setBrainModel(list[0]);
   setBrainStatus(list.length?"Connected. "+list.length+" model"+(list.length===1?"":"s")+" available.":"Provider responded. Enter a model ID if model listing is unsupported.");
  }catch(error){setBrainError(error instanceof Error?error.message:"The Brain connection test failed.");}finally{setTestingBrain(false);}
 };
 const saveTts=()=>{save();};
 const testTts=async()=>{
  const provider=ttsEngine==="vertex-ai"?"vertex-ai":"gemini-api";
  const key=provider==="gemini-api"&&sharedBrainKey&&canShareBrainKey?brainKey.trim():ttsKey.trim();
  if(!key){setTtsStatus(provider==="vertex-ai"?"Add a Vertex AI API key.":"Add a Google Gemini API key, or enable compatible Brain key sharing.");return;}
  if(provider==="vertex-ai"&&!ttsProject.trim()){setTtsStatus("Enter the Google Cloud project ID for Vertex AI TTS.");return;}
  save();setTestingTts(true);setTtsStatus("");
  try{
   const response=await fetch("/api/agent/tts",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify({provider,...(provider==="vertex-ai"?{projectId:ttsProject.trim(),location:ttsLocation}:{}),model:ttsModel,voice:ttsVoice,style:ttsStyle,text:"OpenCraft text to speech is connected."})});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload?.error?.message||(typeof payload?.error==="string"?payload.error:"")||payload?.message||("Gemini TTS returned HTTP "+response.status));
   const parts=payload?.candidates?.[0]?.content?.parts||[];
   const audioPart=parts.find((part:any)=>part?.inlineData?.data||part?.inline_data?.data);
   const encoded=audioPart?.inlineData?.data||audioPart?.inline_data?.data;
   if(!encoded)throw new Error("Google returned no generated audio.");
   const binary=atob(encoded);const bytes=new Uint8Array(binary.length);
   for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
   const mime=String(audioPart?.inlineData?.mimeType||audioPart?.inline_data?.mime_type||"");
   const blob=/wav|mpeg|ogg/i.test(mime)?new Blob([bytes],{type:mime}):pcmToWav(bytes,24000);
   const url=URL.createObjectURL(blob);const audio=new Audio(url);
   audio.onended=()=>URL.revokeObjectURL(url);
   audio.onerror=()=>{URL.revokeObjectURL(url);setTtsStatus("Audio was generated but this browser could not play it.");};
   await audio.play();setTtsStatus("Connected. Gemini generated and played the sample.");
  }catch(error){setTtsStatus(error instanceof Error?error.message:"Gemini TTS connection test failed.");}
  finally{setTestingTts(false);}
 };
 return <div className="ai-settings-page">
  <div className="ai-settings-intro"><span className="ai-settings-icon"><Settings2 size={18}/></span><div><h2>AI &amp; Voice</h2><p>Configure the model that thinks, the engine that speaks, and the connection used for real-time conversation.</p></div></div>
  <section className="ai-config-card">
   <header><span className="ai-config-icon brain"><Settings2 size={17}/></span><div><h3>Brain · Main AI model</h3><p>Used by OpenCraft Agent and document writing tools.</p></div><span className={brainKey.trim()&&brainModel.trim()?"ai-config-badge ready":"ai-config-badge"}>{brainKey.trim()&&brainModel.trim()?"Configured":"Needs setup"}</span></header>
   <div className="ai-config-fields">
    <label>Provider API key<input type="password" autoComplete="off" value={brainKey} onChange={event=>setBrainKey(event.target.value)} placeholder="Paste your NVIDIA NIM or compatible provider key"/></label>
    <div className="ai-config-grid"><label>Model ID<input list="oc-brain-models" value={brainModel} onChange={event=>setBrainModel(event.target.value)} placeholder="Load models or enter an ID"/><datalist id="oc-brain-models">{modelList.map(value=><option key={value} value={value}/>)}</datalist></label><label>OpenAI-compatible endpoint<input value={brainEndpoint} onChange={event=>setBrainEndpoint(event.target.value)} placeholder={DEFAULT_URL}/></label></div>
    <label className="ai-remember"><input type="checkbox" checked={brainRemember} onChange={event=>setBrainRemember(event.target.checked)}/> Remember Brain key on this device</label>
    <div className="ai-config-actions"><button type="button" className="secondary" onClick={()=>void testBrain()} disabled={testingBrain||!brainKey.trim()}>{testingBrain?<LoaderCircle size={14} className="ai-spin"/>:<RefreshCw size={14}/>} Test connection</button><button type="button" onClick={save} disabled={saving}><Save size={14}/> Save settings</button></div>
    {brainStatus&&<p className="ai-feedback success" role="status"><CheckCircle2 size={14}/>{brainStatus}</p>}
    {brainError&&<p className="ai-feedback error" role="alert"><AlertCircle size={14}/>{brainError}</p>}
    <p className="ai-config-footnote">Keys are sent to the same-origin OpenCraft Worker for provider requests. The Worker forwards them and does not store them. Session-only storage is the default.</p>
   </div>
  </section>
  <section className="ai-config-card">
   <header><span className="ai-config-icon voice"><Volume2 size={17}/></span><div><h3>Voice · Text to speech</h3><p>Choose how OpenCraft reads AI replies aloud.</p></div><span className="ai-config-badge ready">Available</span></header>
   <div className="ai-config-fields">
    <label>Speech engine<select value={ttsEngine} onChange={event=>setTtsEngine(event.target.value)}><option value="browser">Built-in browser speech · Free</option><option value="gemini-api">Gemini API · API key</option><option value="vertex-ai">Vertex AI · Google Cloud project</option></select></label>
    <label className="ai-remember"><input type="checkbox" checked={autoSpeak} onChange={event=>setAutoSpeak(event.target.checked)}/> Read new AI replies automatically</label>
    {ttsEngine==="gemini-api"&&<>
     <p className="ai-config-note">Uses the Gemini Developer API. This can reuse the Brain key only when Brain is configured with Google's OpenAI-compatible endpoint. Gemini TTS usage is billable according to your Google AI project.</p>
     <label>Google Gemini API key<input type="password" autoComplete="off" value={ttsKey} onChange={event=>setTtsKey(event.target.value)} placeholder="Google AI Studio / Gemini API key"/></label>
     <label className="ai-remember"><input type="checkbox" checked={ttsRemember} onChange={event=>setTtsRemember(event.target.checked)}/> Remember Google key on this device</label>
     {canShareBrainKey&&<label className="ai-remember"><input type="checkbox" checked={sharedBrainKey} onChange={event=>setSharedBrainKey(event.target.checked)}/> Reuse the Brain's Gemini API key for TTS</label>}
     {!canShareBrainKey&&<p className="ai-config-note">Your Brain endpoint is not Google's OpenAI-compatible Gemini endpoint, so the Brain key cannot be reused. Add a separate Gemini API key. NVIDIA keys do not work with Google APIs.</p>}
    </>}
    {ttsEngine==="vertex-ai"&&<>
     <p className="ai-config-note">Uses Vertex AI in your Google Cloud project. This requires the Vertex AI API to be enabled, billing configured, and a credential authorized for model inference. Test TTS sends a billable sample request.</p>
     <div className="ai-config-grid"><label>Google Cloud project ID<input value={ttsProject} onChange={event=>setTtsProject(event.target.value)} placeholder="your-google-cloud-project"/></label><label>Location<select value={ttsLocation} onChange={event=>setTtsLocation(event.target.value)}><option value="global">Global</option><option value="us">United States</option><option value="eu">European Union</option></select></label></div>
     <label>Vertex AI API key<input type="password" autoComplete="off" value={ttsKey} onChange={event=>setTtsKey(event.target.value)} placeholder="Google Cloud API key"/></label>
     <label className="ai-remember"><input type="checkbox" checked={ttsRemember} onChange={event=>setTtsRemember(event.target.checked)}/> Remember Google key on this device</label>
    </>}
    {ttsEngine!=="browser"&&<>
     <div className="ai-config-grid"><label>TTS model<select value={ttsModel} onChange={event=>setTtsModel(event.target.value)}><option value="gemini-3.8-flash-lite-tts">Gemini 3.8 Flash-Lite TTS · Faster</option><option value="gemini-3.8-flash-tts">Gemini 3.8 Flash TTS · Expressive</option></select></label><label>Voice<select value={ttsVoice} onChange={event=>setTtsVoice(event.target.value)}>{["Kore","Aoede","Charon","Fenrir","Puck","Leda","Orus","Zephyr"].map(voice=><option key={voice} value={voice}>{voice}</option>)}</select></label></div>
     <label>Speaking style (optional)<input value={ttsStyle} onChange={event=>setTtsStyle(event.target.value)} placeholder="Warm, clear, natural pace"/></label>
     <button type="button" className="secondary" onClick={()=>void testTts()} disabled={testingTts}>{testingTts?<LoaderCircle className="ai-spin" size={14}/>:<Volume2 size={14}/>} Test TTS</button>
    </>}
    {ttsEngine==="browser"&&<p className="ai-config-note">Uses speech available on this device. No API key or paid service is required. Voice quality and available languages depend on the browser and operating system.</p>}
    <div className="ai-config-actions"><button type="button" onClick={saveTts} disabled={saving}><Save size={14}/> Save voice settings</button>{ttsStatus&&<span className="ai-feedback" role="status">{ttsStatus}</span>}</div>
   </div>
  </section>
  <section className="ai-config-card">
   <header><span className="ai-config-icon live"><Mic size={17}/></span><div><h3>Live dialogue · Real-time voice</h3><p>Two-way streaming conversation with interruption support.</p></div><span className="ai-config-badge planned">Not connected</span></header>
   <div className="ai-config-fields"><p className="ai-config-note">{liveStatus}</p><p className="ai-config-footnote">The current voice input is turn-based browser dictation plus spoken replies. It is not a full-duplex Live API session. A future Live connection needs a server-side Google Cloud OAuth/ADC flow; do not paste a long-lived service credential into the browser.</p><a href="https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/models/live-api" target="_blank" rel="noopener noreferrer">Gemini Live API authentication and session guide ↗</a></div>
  </section>
  <section className="ai-config-card ai-sharing-card">
   <header><span className="ai-config-icon"><KeyRound size={17}/></span><div><h3>Credential sharing</h3><p>One key can only be shared where the underlying API accepts the same credential.</p></div></header>
   <div className="ai-config-fields">
    <div className="ai-sharing-row"><span>Brain → document Writer / Refiner</span><b className="ai-sharing-ready">Shared automatically</b></div>
    <div className="ai-sharing-row"><span>Brain → Browser TTS</span><b className="ai-sharing-ready">No key required</b></div>
    <div className="ai-sharing-row"><span>Brain → Gemini API TTS</span><b>{canShareBrainKey?"Optional shared Gemini key":"Separate Google Gemini key"}</b></div>
    <div className="ai-sharing-row"><span>Brain → Gemini Live</span><b>Separate OAuth / ADC</b></div>
   </div>
  </section>
 </div>;
}
