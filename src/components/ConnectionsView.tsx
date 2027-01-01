import {useState,type FormEvent} from "react";
import {AutomationConnections} from "@/components/AutomationConnections";
import {Activity, Plus, Trash2, X, Zap} from "lucide-react";

type ConnectionKind = "MCP" | "API";
type Scope = "all" | "daily" | "selected";
type Permission = "Read only" | "Write only" | "Read and write";
type AccessMode = "Public" | "API Key";

type ConnectionDraft = {
  id:string;
  kind:ConnectionKind;
  name:string;
  scope:Scope;
  permission:Permission;
  accessMode:AccessMode;
  documentIds:string[];
};

type DocumentOption = {id:string;title:string;text:string};
type Props = {documents:DocumentOption[]};

const STORAGE_KEY = "oc-connections";
const readConnections = ():ConnectionDraft[] => {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const scopeLabel = (scope:Scope) => scope==="all"?"All Documents":scope==="daily"?"Daily Notes & Tasks":"Selected Documents";

export function ConnectionsView({documents}:Props) {
  const [connections,setConnections] = useState<ConnectionDraft[]>(readConnections);
  const [kind,setKind] = useState<ConnectionKind|null>(null);
  const [editingId,setEditingId] = useState<string|null>(null);
  const [name,setName] = useState("");
  const [scope,setScope] = useState<Scope>("all");
  const [permission,setPermission] = useState<Permission>("Read only");
  const [accessMode,setAccessMode] = useState<AccessMode>("API Key");
  const [documentIds,setDocumentIds] = useState<string[]>([]);
  const [error,setError] = useState("");
  const [selectedDocumentId,setSelectedDocumentId] = useState("");
  const [shareStatus,setShareStatus] = useState("");
  const [fallbackPrompt,setFallbackPrompt] = useState("");

  const persist = (next:ConnectionDraft[]) => {
    setConnections(next);
    localStorage.setItem(STORAGE_KEY,JSON.stringify(next));
  };

  const close = () => {
    setKind(null);
    setEditingId(null);
    setError("");
  };

  const startCreate = (nextKind:ConnectionKind) => {
    setKind(nextKind);
    setEditingId(null);
    setName(nextKind==="MCP"?"My MCP Connection":"My API Connection");
    setScope("all");
    setPermission("Read only");
    setAccessMode("API Key");
    setDocumentIds([]);
    setError("");
  };

  const startEdit = (connection:ConnectionDraft) => {
    setKind(connection.kind);
    setEditingId(connection.id);
    setName(connection.name);
    setScope(connection.scope);
    setPermission(connection.permission);
    setAccessMode(connection.accessMode);
    setDocumentIds(connection.documentIds);
    setError("");
  };

  const save = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter a connection name.");
      return;
    }
    if (scope==="selected" && documentIds.length===0) {
      setError("Choose at least one document.");
      return;
    }
    if (!kind) return;
    const record:ConnectionDraft = {
      id:editingId || (typeof crypto!=="undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now())),
      kind,
      name:name.trim(),
      scope,
      permission,
      accessMode,
      documentIds
    };
    persist(editingId ? connections.map(item=>item.id===editingId?record:item) : [record,...connections]);
    close();
  };

  const remove = (id:string) => persist(connections.filter(item=>item.id!==id));
  const selectedDocument = documents.find(item=>item.id===(selectedDocumentId||documents[0]?.id));
  const continueInChatGPT = async () => {
    if(!selectedDocument)return;
    const prompt = [
      "Help me work with this document from OpenCraft. Be practical and concise.",
      "Document title: "+selectedDocument.title,
      "Document content:",
      (selectedDocument.text||"").slice(0,12000),
      (selectedDocument.text||"").length>12000?"[Document shortened to the first 12,000 characters.]":""
    ].filter(Boolean).join("\n\n");
    const tab=window.open("https://chatgpt.com/","_blank");
    if(tab)tab.opener=null;
    try {
      await navigator.clipboard.writeText(prompt);
      setFallbackPrompt("");
      setShareStatus("Copied. Paste the page into your ChatGPT conversation.");
    } catch {
      setFallbackPrompt(prompt);
      setShareStatus("Clipboard access was blocked. Copy the prompt below.");
    }
  };
  const shareDocumentToWhatsApp = () => {
    if(!selectedDocument)return;
    const message="OpenCraft · "+selectedDocument.title+"\n\n"+(selectedDocument.text||"").slice(0,3000);
    const tab=window.open("https://wa.me/?text="+encodeURIComponent(message),"_blank");
    if(tab)tab.opener=null;
    setShareStatus("WhatsApp opened. Choose a recipient and press Send.");
  };
  const toggleDocument = (id:string) => setDocumentIds(current=>current.includes(id)?current.filter(item=>item!==id):[...current,id]);

  const section = (type:ConnectionKind) => {
    const items = connections.filter(item=>item.kind===type);
    const Icon = type==="MCP"?Zap:Activity;
    const title = type==="MCP"?"Your MCP Connections":"Your API Connections";
    const subtitle = type==="MCP"?"For AI tools to access your docs":"For building workflows and shortcuts";
    const createLabel = type==="MCP"?"Create Your First MCP Connection":"Add Your First API Connection";
    return <section className="connections-group" aria-labelledby={"connections-"+type.toLowerCase()}>
      <header className="connections-group-heading">
        <h2 id={"connections-"+type.toLowerCase()}>{title}</h2>
        <p>{subtitle}</p>
      </header>
      <div className="connections-items">
        {items.map(item=><article className="connection-saved-card" key={item.id}>
          <span className="connection-saved-icon"><Icon size={17}/></span>
          <span className="connection-saved-copy">
            <strong>{item.name}</strong>
            <small>{scopeLabel(item.scope)} <span aria-hidden="true">·</span> {item.permission}</small>
          </span>
          <span className="connection-local-state">Draft</span>
          <button className="connection-card-action" type="button" onClick={()=>startEdit(item)}>Edit</button>
          <button className="connection-card-action danger" type="button" aria-label={"Delete "+item.name} onClick={()=>remove(item.id)}><Trash2 size={14}/></button>
        </article>)}
        <button className="connection-create-card" type="button" onClick={()=>startCreate(type)}>
          <span className="connection-create-plus"><Plus size={17}/></span>
          <strong>{items.length ? "Add "+(type==="MCP"?"MCP":"API")+" Connection" : createLabel}</strong>
          <small>{subtitle}</small>
        </button>
      </div>
    </section>;
  };

  return <section className="connections-view">
    <header className="connections-page-header"><h1>Connections</h1><p>Start with simple sharing. Advanced connections stay out of the way until you need them.</p></header>
    <div className="connections-quick-grid">
      <article className="connections-quick-card">
        <div className="connections-quick-top"><span className="connections-quick-icon chatgpt"><Zap size={17}/></span><span className="connections-quick-status">No API key</span></div>
        <h2>Continue in ChatGPT</h2>
        <p>Use your existing ChatGPT account. OpenCraft copies this page and opens ChatGPT for you to paste into a chat.</p>
        <select aria-label="Choose a document for ChatGPT" value={selectedDocument?.id||""} onChange={event=>setSelectedDocumentId(event.target.value)} disabled={!documents.length}>
          {documents.length===0?<option value="">No documents available</option>:documents.map(doc=><option key={doc.id} value={doc.id}>{doc.title}</option>)}
        </select>
        <button type="button" className="connections-quick-action" onClick={()=>void continueInChatGPT()} disabled={!selectedDocument}>Continue in ChatGPT</button>
        <small>Nothing is copied until you press the button. Chat history is not connected.</small>
        <details className="connections-explainer"><summary>Why not sign in directly?</summary><p>OpenAI's open-source ChatGPT-plan flow uses a local callback. Remote hosted apps need OpenAI partner approval. This handoff works now without an API key.</p><a href="https://developers.openai.com/siwc" target="_blank" rel="noreferrer">OpenAI integration guide ↗</a></details>
      </article>
      <article className="connections-quick-card">
        <div className="connections-quick-top"><span className="connections-quick-icon whatsapp"><Activity size={17}/></span><span className="connections-quick-status">No API key</span></div>
        <h2>Share with WhatsApp</h2>
        <p>Share a page to a WhatsApp chat. You choose the recipient and confirm the message in WhatsApp.</p>
        <select aria-label="Choose a document for WhatsApp" value={selectedDocument?.id||""} onChange={event=>setSelectedDocumentId(event.target.value)} disabled={!documents.length}>
          {documents.length===0?<option value="">No documents available</option>:documents.map(doc=><option key={doc.id} value={doc.id}>{doc.title}</option>)}
        </select>
        <button type="button" className="connections-quick-action whatsapp-action" onClick={shareDocumentToWhatsApp} disabled={!selectedDocument}>Share in WhatsApp</button>
        <small>This is click-to-chat sharing, not an automated WhatsApp bot.</small>
        <details className="connections-explainer"><summary>What about a WhatsApp bot?</summary><p>Two-way bot messaging needs Meta's WhatsApp Cloud API, a business phone number, a webhook and secure server-side tokens. Message charges may apply.</p><a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/" target="_blank" rel="noreferrer">Meta WhatsApp Cloud API ↗</a></details>
      </article>
    </div>
    <AutomationConnections/>
    {shareStatus&&<p className="connections-share-status" role="status">{shareStatus}</p>}
    {fallbackPrompt&&<textarea className="connections-fallback-prompt" aria-label="Prompt to copy into ChatGPT" value={fallbackPrompt} readOnly onFocus={event=>event.currentTarget.select()}/>}
    <details className="connections-advanced">
      <summary>Developer setup (optional)</summary>
      <p>These are advanced local drafts for developers. Saving them does not create a live MCP server or API endpoint. Most people can ignore this section.</p>
      {section("MCP")}
      {section("API")}
    </details>

    {kind&&<div className="connections-modal-backdrop" onMouseDown={event=>event.target===event.currentTarget&&close()}>
      <form className="connections-modal" onSubmit={save} aria-labelledby="connections-modal-title">
        <div className="connections-modal-top">
          <div className="connections-modal-mark">{kind==="MCP"?<Zap size={18}/>:<Activity size={18}/>}</div>
          <button type="button" className="connections-modal-close" onClick={close} aria-label="Close"><X size={17}/></button>
        </div>
        <h2 id="connections-modal-title">{editingId?"Connection Settings":kind==="MCP"?"New MCP Connection":"New API Connection"}</h2>
        <label className="connections-field">
          <span>Name</span>
          <input value={name} onChange={event=>setName(event.target.value)} autoFocus maxLength={60}/>
        </label>
        <label className="connections-field">
          <span>Documents</span>
          <select value={scope} onChange={event=>setScope(event.target.value as Scope)}>
            <option value="all">All Documents</option>
            <option value="daily">Daily Notes &amp; Tasks</option>
            <option value="selected">Selected Documents</option>
          </select>
        </label>
        {scope==="selected"&&<div className="connections-document-picker">
          {documents.length===0?<p>No documents available.</p>:documents.map(doc=><label key={doc.id}>
            <input type="checkbox" checked={documentIds.includes(doc.id)} onChange={()=>toggleDocument(doc.id)}/>
            <span>{doc.title}</span>
          </label>)}
        </div>}
        <div className="connections-field-grid">
          <label className="connections-field">
            <span>Permission Level</span>
            <select value={permission} onChange={event=>setPermission(event.target.value as Permission)}>
              <option>Read only</option>
              <option>Write only</option>
              <option>Read and write</option>
            </select>
          </label>
          <label className="connections-field">
            <span>Access Mode</span>
            <select value={accessMode} onChange={event=>setAccessMode(event.target.value as AccessMode)}>
              <option>API Key</option>
              <option>Public</option>
            </select>
          </label>
        </div>
        {error&&<p className="connections-form-error" role="alert">{error}</p>}
        <p className="connections-draft-note">Saved as a local draft. A live endpoint is not created yet.</p>
        <div className="connections-modal-actions">
          <button type="button" className="connections-cancel" onClick={close}>Cancel</button>
          <button type="submit" className="connections-save">{editingId?"Save Changes":"Save Draft"}</button>
        </div>
      </form>
    </div>}
  </section>;
}
