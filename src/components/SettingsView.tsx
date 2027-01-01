import {useEffect,useState,type FormEvent} from "react";
import type {CSSProperties, ReactNode} from "react";
import {Bell, Check, ChevronRight, Copy, FileText, Globe, Info, MoreHorizontal, Palette, Plug, Settings2, Sparkles, Tag as TagIcon, Trash2, Users, UserRound, type LucideIcon} from "lucide-react";
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator,DropdownMenuTrigger} from "@/components/ui/dropdown-menu";
import {AISettingsPanel} from "@/components/AISettingsPanel";

export type SettingsTab =
  | "Appearance & Sound"
  | "Notifications"
  | "AI & Voice"
  | "Integrations"
  | "Advanced"
  | "My Spaces"
  | "About"
  | "Account Settings"
  | "Templates"
  | "Tags"
  | "Published Content"
  | "Space Settings";

export type ThemeMode = "system" | "light" | "dark";

type Accent = {name:string; value:string};

type SpaceSummary={id:string;name:string;role:string};
type PublishedPageSummary={id:string;documentId:string;title:string;slug:string;isPublished:boolean;publishedAt:string};
type PublishableDocument={id:string;title:string};

type Props = {
  publishedPages:PublishedPageSummary[];
  publishableDocuments:PublishableDocument[];
  onPublishDocument:(documentId:string)=>Promise<string|null>;
  onSetPublishedStatus:(id:string,isPublished:boolean)=>Promise<string|null>;
  onDeletePublishedPage:(id:string)=>Promise<string|null>;
  onCopyPublishedLink:(slug:string)=>Promise<void>;
  spaces:SpaceSummary[];
  currentSpaceId:string|null;
  currentSpaceName:string;
  currentSpaceRole:string;
  onSwitchSpace:(id:string)=>void;
  onCreateSpace:(name:string)=>Promise<string|null>;
  onRenameSpace:(name:string)=>Promise<string|null>;
  tab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  accentColor: string;
  onAccentChange: (value: string) => void;
  inAppEnabled: boolean;
  browserEnabled: boolean;
  emailEnabled: boolean;
  onInAppChange: (enabled: boolean) => void;
  onBrowserChange: (enabled: boolean) => void;
  onEmailChange: (enabled: boolean) => void;
  authUser: any;
  onOpenProfile: () => void;
  onOpenConnections: () => void;
  onOpenTemplates: () => void;
  onOpenInvite: () => void;
  templateDocs: {id:string;title:string;emoji:string}[];
  onCreateTemplate: () => void;
  onOpenTemplate: (id:string) => void;
  onUseTemplate: (id:string) => void;
  onDuplicateTemplate: (id:string) => void;
  onMoveTemplate: (id:string) => void;
  onDeleteTemplate: (id:string) => void;
  tagsEnabled: boolean;
  onTagsEnabledChange: (enabled:boolean) => void;
  ignoreHexTags: boolean;
  onIgnoreHexTagsChange: (enabled:boolean) => void;
  ignoreNumberTags: boolean;
  onIgnoreNumberTagsChange: (enabled:boolean) => void;
  ignoreList: string[];
  onAddIgnoreRule: (rule:string) => void;
  onRemoveIgnoreRule: (rule:string) => void;
};

const accents: Accent[] = [
  {name:"Blue",value:"#668fbd"},
  {name:"Purple",value:"#9275bd"},
  {name:"Pink",value:"#ce7fa1"},
  {name:"Red",value:"#c86e70"},
  {name:"Orange",value:"#ce895d"},
  {name:"Yellow",value:"#b69a52"},
  {name:"Green",value:"#729b79"},
  {name:"Teal",value:"#64a09e"},
  {name:"Indigo",value:"#7483bd"},
  {name:"Gray",value:"#858b94"}
];

function Switch({checked,onChange,label,disabled=false}:{checked:boolean;onChange:(value:boolean)=>void;label:string;disabled?:boolean}) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={"settings-switch"+(checked?" is-on":"")} onClick={()=>onChange(!checked)}><span/></button>;
}

function SettingRow({title,description,action}:{title:string;description?:string;action:ReactNode}) {
  return <div className="craft-setting-row">
    <div className="craft-setting-copy"><b>{title}</b>{description&&<span>{description}</span>}</div>
    <div className="craft-setting-action">{action}</div>
  </div>;
}

function NavItem({name,selected,icon:Icon,onClick}:{name:SettingsTab;selected:boolean;icon:LucideIcon;onClick:()=>void}) {
  return <button type="button" className={"craft-settings-nav-item"+(selected?" selected":"")} onClick={onClick}>
    <Icon size={15}/><span>{name}</span>
  </button>;
}

function EmptyPage({message}:{message:string}) {
  return <div className="craft-settings-empty">{message}</div>;
}

export function SettingsView(props:Props) {
  const [online,setOnline]=useState(()=>navigator.onLine);
  useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener("online",update);window.addEventListener("offline",update);return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);};},[]);
  const {
    tab,onTabChange,themeMode,onThemeChange,accentColor,onAccentChange,
    inAppEnabled,browserEnabled,emailEnabled,onInAppChange,onBrowserChange,onEmailChange,
    authUser,onOpenProfile,onOpenConnections,onOpenTemplates,onOpenInvite,
    templateDocs,onCreateTemplate,onOpenTemplate,onUseTemplate,onDuplicateTemplate,onMoveTemplate,onDeleteTemplate,
    tagsEnabled,onTagsEnabledChange,ignoreHexTags,onIgnoreHexTagsChange,ignoreNumberTags,onIgnoreNumberTagsChange,
    ignoreList,onAddIgnoreRule,onRemoveIgnoreRule,
    spaces,currentSpaceId,currentSpaceName,currentSpaceRole,onSwitchSpace,onCreateSpace,onRenameSpace,
    publishedPages,publishableDocuments,onPublishDocument,onSetPublishedStatus,onDeletePublishedPage,onCopyPublishedLink
  }=props;
  const displayName=authUser?.user_metadata?.full_name||authUser?.user_metadata?.name||authUser?.email?.split("@")[0]||"OpenCraft account";
  const provider=authUser?.app_metadata?.provider||"Google";
  const [newIgnoreRule,setNewIgnoreRule]=useState("");
  const [publishDocumentId,setPublishDocumentId]=useState("");
  const [publishing,setPublishing]=useState(false);
  const [publishMessage,setPublishMessage]=useState("");
  const [copiedSlug,setCopiedSlug]=useState("");
  const [newSpaceName,setNewSpaceName]=useState("");
  const [spaceNameDraft,setSpaceNameDraft]=useState(currentSpaceName);
  const [spaceActionMessage,setSpaceActionMessage]=useState("");
  const [spaceSaving,setSpaceSaving]=useState(false);
  useEffect(()=>setSpaceNameDraft(currentSpaceName),[currentSpaceId,currentSpaceName]);
  const canManageSpace=currentSpaceRole==="owner"||currentSpaceRole==="admin";
  const submitNewSpace=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();setSpaceSaving(true);setSpaceActionMessage("");const error=await onCreateSpace(newSpaceName);setSpaceSaving(false);if(error){setSpaceActionMessage(error);return;}setNewSpaceName("");setSpaceActionMessage("Space created.");};
  const saveSpaceName=async()=>{setSpaceSaving(true);setSpaceActionMessage("");const error=await onRenameSpace(spaceNameDraft);setSpaceSaving(false);setSpaceActionMessage(error||"Space name saved.");};
  const canPublish=currentSpaceRole==="owner"||currentSpaceRole==="admin"||currentSpaceRole==="editor";
  const submitPublish=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();if(!publishDocumentId)return;setPublishing(true);setPublishMessage("");const error=await onPublishDocument(publishDocumentId);setPublishing(false);setPublishMessage(error||"Your page is live.");};
  const togglePage=async(id:string,isPublished:boolean)=>{setPublishing(true);setPublishMessage("");const error=await onSetPublishedStatus(id,isPublished);setPublishing(false);setPublishMessage(error||(isPublished?"Page published.":"Page unpublished."));};
  const removePage=async(id:string)=>{if(!window.confirm("Remove this published page and its public link?"))return;setPublishing(true);const error=await onDeletePublishedPage(id);setPublishing(false);setPublishMessage(error||"Published page removed.");};
  const copyPage=async(slug:string)=>{try{await onCopyPublishedLink(slug);setCopiedSlug(slug);setPublishMessage("Public link copied.");}catch{setPublishMessage("Could not copy the link. Open the public page to copy its URL.");}};

  const spaceItems:[SettingsTab,LucideIcon][]=[
    ["Templates",FileText],
    ["Published Content",Globe],
    ["Tags",TagIcon],
    ["Space Settings",Settings2]
  ];
  const preferenceItems:[SettingsTab,LucideIcon][]=[
    ["Appearance & Sound",Palette],
    ["Notifications",Bell],
    ["AI & Voice",Sparkles],
    ["Integrations",Plug],
    ["Advanced",Settings2]
  ];
  const accountItems:[SettingsTab,LucideIcon][]=[
    ["My Spaces",Users],
    ["Account Settings",UserRound],
    ["About",Info]
  ];

  return <section className="craft-settings-view">
    <header className="craft-settings-header"><h1>Settings</h1></header>
    <div className="craft-settings-layout">
      <nav className="craft-settings-nav" aria-label="Settings">
        <div className="craft-settings-space">
          <span className="craft-settings-space-icon">C</span>
          <span><b>{currentSpaceName}</b><small>{currentSpaceRole}</small></span>
        </div>
        <div className="craft-settings-nav-group">
          <span className="craft-settings-nav-label">MY SPACE</span>
          {spaceItems.map(([name,icon])=><NavItem key={name} name={name} icon={icon} selected={tab===name} onClick={()=>onTabChange(name)}/>)}
        </div>
        <div className="craft-settings-nav-group">
          <span className="craft-settings-nav-label">SETTINGS</span>
          {preferenceItems.map(([name,icon])=><NavItem key={name} name={name} icon={icon} selected={tab===name} onClick={()=>onTabChange(name)}/>)}
        </div>
        <div className="craft-settings-nav-group">
          <span className="craft-settings-nav-label">ACCOUNT</span>
          {accountItems.map(([name,icon])=><NavItem key={name} name={name} icon={icon} selected={tab===name} onClick={()=>onTabChange(name)}/>)}
        </div>
      </nav>

      <div className="craft-settings-content">
        {tab==="Appearance & Sound"&&<>
          <h2>Appearance &amp; Sound</h2>
          <section className="craft-settings-section">
            <h3>Appearance</h3>
            <div className="craft-theme-options">
              {(["system","light","dark"] as ThemeMode[]).map(mode=><button type="button" key={mode} className={"craft-theme-option"+(themeMode===mode?" selected":"")} onClick={()=>onThemeChange(mode)}>
                <span className={"craft-theme-preview "+mode}>
                  <i/><i/><i/>
                </span>
                <span className="craft-theme-option-name">{mode==="system"?"System":mode==="light"?"Light":"Dark"}</span>
                {themeMode===mode&&<Check size={14} className="craft-theme-check"/>}
              </button>)}
            </div>
          </section>
          <section className="craft-settings-section">
            <h3>Accent Color</h3>
            <div className="craft-accent-options" role="radiogroup" aria-label="Accent color">
              {accents.map(accent=><button type="button" key={accent.name} role="radio" aria-checked={accentColor===accent.value} aria-label={accent.name} title={accent.name} className={"craft-accent-swatch"+(accentColor===accent.value?" selected":"")} style={{"--swatch":accent.value} as CSSProperties} onClick={()=>onAccentChange(accent.value)}>
                {accentColor===accent.value&&<Check size={14}/>}
              </button>)}
            </div>
          </section>
        </>}

        {tab==="Notifications"&&<>
          <h2>Notifications</h2>
          <section className="craft-settings-section">
            <h3>Notifications</h3>
            <SettingRow title="In-app notifications" description="Show activity in the notification panel." action={<Switch checked={inAppEnabled} onChange={onInAppChange} label="In-app notifications"/>}/>
            <SettingRow title="Desktop notifications" description="Show alerts while OpenCraft is open. Background push is not configured." action={<Switch checked={browserEnabled} onChange={onBrowserChange} label="Desktop notifications"/>}/>
            <SettingRow title="Email notifications" description="Email delivery is not available yet." action={<Switch checked={false} onChange={()=>{}} label="Email notifications" disabled/>}/>
          </section>
        </>}

        {tab==="Account Settings"&&<>
          <h2>Account Settings</h2>
          <section className="craft-settings-section">
            <h3>Account</h3>
            <SettingRow title="Name" description={displayName} action={<button type="button" className="craft-settings-link" onClick={onOpenProfile}>Edit <ChevronRight size={14}/></button>}/>
            <SettingRow title="Email" description={authUser?.email||"No email address available"} action={<span className="craft-settings-secondary">{provider==="google"?"Google":provider}</span>}/>
            <SettingRow title="Profile" description="Manage your account name and sign-in details." action={<button type="button" className="craft-settings-link" onClick={onOpenProfile}>Open <ChevronRight size={14}/></button>}/>
          </section>
        </>}

        {tab==="My Spaces"&&<>
          <h2>My Spaces</h2>
          <p className="craft-settings-note">Each space has its own documents and tasks.</p>
          <section className="craft-settings-section">
            <div className="craft-settings-section-header"><h3>Your Spaces</h3><span className="craft-settings-secondary">{spaces.length} total</span></div>
            {spaces.length===0?<EmptyPage message="No spaces are available for this account yet."/>:<div className="craft-spaces-list">{spaces.map(space=><div className={"craft-space-list-row"+(space.id===currentSpaceId?" is-current":"")} key={space.id}><span className="craft-settings-space-icon">{space.name.slice(0,1).toUpperCase()}</span><span className="craft-settings-space-name"><b>{space.name}</b><small>{space.role}</small></span>{space.id===currentSpaceId?<span className="craft-settings-current">Current</span>:<button type="button" className="craft-settings-link" onClick={()=>onSwitchSpace(space.id)}>Switch <ChevronRight size={14}/></button>}</div>)}</div>}
          </section>
          <section className="craft-settings-section">
            <h3>Create a Space</h3>
            <form className="craft-space-create-form" onSubmit={submitNewSpace}><input maxLength={80} value={newSpaceName} onChange={event=>setNewSpaceName(event.target.value)} placeholder="Space name" aria-label="New space name"/><button type="submit" disabled={spaceSaving||!newSpaceName.trim()}>{spaceSaving?"Creating…":"Create Space"}</button></form>
            {spaceActionMessage&&<p className="craft-settings-feedback" role="status">{spaceActionMessage}</p>}
          </section>
        </>}

        {tab==="Space Settings"&&<>
          <h2>Space Settings</h2>
          <section className="craft-settings-section">
            <h3>{currentSpaceName}</h3>
            <div className="craft-space-rename-row"><label htmlFor="craft-space-name">Space name</label><div><input id="craft-space-name" maxLength={80} value={spaceNameDraft} onChange={event=>setSpaceNameDraft(event.target.value)} disabled={!canManageSpace}/><button type="button" onClick={()=>void saveSpaceName()} disabled={spaceSaving||!canManageSpace||!spaceNameDraft.trim()||spaceNameDraft.trim()===currentSpaceName}>{spaceSaving?"Saving…":"Save"}</button></div></div>
            {spaceActionMessage&&<p className="craft-settings-feedback" role="status">{spaceActionMessage}</p>}
            <SettingRow title="Role" description={currentSpaceRole} action={<span className="craft-settings-secondary">{canManageSpace?"Can manage space":"Limited access"}</span>}/>
            <SettingRow title="Members &amp; Invites" description="Invite people to collaborate in this space." action={<button type="button" className="craft-settings-link" onClick={onOpenInvite}>Manage <ChevronRight size={14}/></button>}/>
            <SettingRow title="Tags" description="Organize documents with tags." action={<button type="button" className="craft-settings-link" onClick={()=>onTabChange("Tags")}>Open <ChevronRight size={14}/></button>}/>
            <SettingRow title="Templates" description="View templates created in this space." action={<button type="button" className="craft-settings-link" onClick={onOpenTemplates}>Open <ChevronRight size={14}/></button>}/>
          </section>
        </>}

{tab==="Tags"&&<>
          <h2>Tags</h2>
          <p className="craft-settings-note">These settings apply only to your account.</p>
          <section className="craft-settings-section">
            <SettingRow title="Use Tags" description="Recognize hashtags in your documents and tasks." action={<Switch checked={tagsEnabled} onChange={onTagsEnabledChange} label="Use Tags"/>}/>
          </section>
          <section className="craft-settings-section">
            <h3>Ignore List</h3>
            <p className="craft-settings-note">Matching tags are ignored.</p>
            <SettingRow title="Hex Color Value" action={<Switch checked={ignoreHexTags} onChange={onIgnoreHexTagsChange} label="Ignore hex color values"/>}/>
            <SettingRow title="Numbers" action={<Switch checked={ignoreNumberTags} onChange={onIgnoreNumberTagsChange} label="Ignore number-only tags"/>}/>
            {ignoreList.map(rule=><div className="craft-tag-ignore-item" key={rule}><span>#{rule}</span><button type="button" onClick={()=>onRemoveIgnoreRule(rule)} aria-label={"Remove "+rule}>×</button></div>)}
            <form className="craft-tag-ignore-form" onSubmit={event=>{event.preventDefault();const rule=newIgnoreRule.trim().replace(/^#/,"").toLowerCase();if(!rule)return;onAddIgnoreRule(rule);setNewIgnoreRule("");}}>
              <input value={newIgnoreRule} onChange={event=>setNewIgnoreRule(event.target.value)} placeholder="Add a tag pattern" aria-label="Custom ignored tag pattern"/>
              <button type="submit" disabled={!newIgnoreRule.trim()}>Add Custom Rule</button>
            </form>
          </section>
        </>}

        {tab==="Templates"&&<>
          <h2>Templates</h2>
          <section className="craft-settings-section">
            <div className="craft-settings-section-header">
              <h3>Space Templates</h3>
              <button type="button" className="craft-settings-link" onClick={onCreateTemplate}><span>New Template</span></button>
            </div>
            {templateDocs.length===0?<EmptyPage message="No custom templates yet."/>:
              <div className="craft-settings-template-list">
                {templateDocs.map(template=><div className="craft-settings-template-row" key={template.id}>
                  <span className="craft-settings-template-icon">{template.emoji}</span>
                  <button type="button" className="craft-settings-template-name" onClick={()=>onOpenTemplate(template.id)}>{template.title}</button>
                  <button type="button" className="craft-settings-template-use" onClick={()=>onUseTemplate(template.id)}>Use</button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className="craft-settings-template-more" aria-label={"More actions for "+template.title}><MoreHorizontal size={16}/></button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onSelect={()=>onOpenTemplate(template.id)}>Edit</DropdownMenuItem>
                      <DropdownMenuItem onSelect={()=>onUseTemplate(template.id)}>Use Template</DropdownMenuItem>
                      <DropdownMenuItem onSelect={()=>onDuplicateTemplate(template.id)}><Copy size={14}/> Duplicate</DropdownMenuItem>
                      <DropdownMenuItem onSelect={()=>onMoveTemplate(template.id)}>Move out of My Templates</DropdownMenuItem>
                      <DropdownMenuSeparator/>
                      <DropdownMenuItem className="text-red-600 focus:text-red-600" onSelect={()=>onDeleteTemplate(template.id)}><Trash2 size={14}/> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>)}
              </div>
            }
          </section>
        </>}

        {tab==="Published Content"&&<>
          <h2>Published Content</h2>
          <p className="craft-settings-note">Anyone with the link can view a published page.</p>
          {canPublish&&<section className="craft-settings-section">
            <h3>Publish a Document</h3>
            <form className="craft-publish-form" onSubmit={submitPublish}>
              <select value={publishDocumentId} onChange={event=>setPublishDocumentId(event.target.value)} aria-label="Choose a document">
                <option value="">Choose a document…</option>
                {publishableDocuments.map(document=><option value={document.id} key={document.id}>{document.title}</option>)}
              </select>
              <button type="submit" disabled={publishing||!publishDocumentId}>{publishing?"Publishing…":"Publish"}</button>
            </form>
          </section>}
          <section className="craft-settings-section">
            <div className="craft-settings-section-header"><h3>Published Pages</h3><span className="craft-settings-secondary">{publishedPages.filter(page=>page.isPublished).length} live</span></div>
            {publishedPages.length===0?<EmptyPage message="No published pages yet."/>:<div className="craft-published-list">{publishedPages.map(page=><article className="craft-published-row" key={page.id}>
              <div className="craft-published-icon"><Globe size={16}/></div>
              <div className="craft-published-copy"><b>{page.title}</b><small>{page.isPublished?"Live · ":"Unpublished · "}{new Date(page.publishedAt).toLocaleDateString()}</small><a href={"/p/"+encodeURIComponent(page.slug)} target="_blank" rel="noreferrer">/p/{page.slug}</a></div>
              <span className={"craft-published-status"+(page.isPublished?" is-live":"")}>{page.isPublished?"Live":"Private"}</span>
              <div className="craft-published-actions">
                {page.isPublished&&<button type="button" onClick={()=>void copyPage(page.slug)} title="Copy public link">{copiedSlug===page.slug?<Check size={14}/>:<Copy size={14}/>}</button>}
                {canPublish&&<button type="button" disabled={publishing} onClick={()=>void togglePage(page.id,!page.isPublished)}>{page.isPublished?"Unpublish":"Publish"}</button>}
                {canPublish&&<button type="button" disabled={publishing} onClick={()=>void removePage(page.id)} title="Remove published page"><Trash2 size={14}/></button>}
              </div>
            </article>)}</div>}
            {publishMessage&&<p className="craft-settings-feedback" role="status">{publishMessage}</p>}
          </section>
        </>}

        {tab==="Integrations"&&<>
          <h2>Integrations</h2>
          <section className="craft-settings-section">
            <h3>Connected Services</h3>
            <EmptyPage message="No external accounts are linked here. Connections contains manual handoffs and setup drafts, not live account integrations."/>
            <button type="button" className="craft-settings-link craft-settings-open-link" onClick={onOpenConnections}>Open Connections <ChevronRight size={14}/></button>
          </section>
        </>}

        {tab==="AI & Voice"&&<AISettingsPanel/>}

        {tab==="Advanced"&&<>
          <h2>Advanced</h2>
          <p className="craft-settings-note">Diagnostics for this browser and the active workspace. These checks do not modify or clear your data.</p>
          <section className="craft-settings-section">
            <h3>Environment</h3>
            <SettingRow title="Network connection" description={online?"Browser reports an online connection.":"Browser reports that it is offline."} action={<span className="craft-settings-secondary">{online?"Online":"Offline"}</span>}/>
            <SettingRow title="Active workspace" description={props.currentSpaceName||"No workspace selected"} action={<span className="craft-settings-secondary">{props.currentSpaceId?"Connected":"Local"}</span>}/>
            <SettingRow title="Secure context" description="Required for microphone and some browser APIs." action={<span className="craft-settings-secondary">{window.isSecureContext?"Available":"Unavailable"}</span>}/>
            <SettingRow title="Desktop notifications" description="Browser notification permission." action={<span className="craft-settings-secondary">{!("Notification" in window)?"Unsupported":Notification.permission}</span>}/>
            <SettingRow title="Signed-in account" description={props.authUser?.email||"Not signed in"} action={<span className="craft-settings-secondary">{props.authUser?"Authenticated":"Guest"}</span>}/>
          </section>
        </>}

        {tab==="About"&&<>
          <h2>About</h2>
          <section className="craft-settings-section">
            <h3>OpenCraft</h3>
            <SettingRow title="Version" description="0.2.0" action={<span className="craft-settings-secondary">Early access</span>}/>
          </section>
        </>}
      </div>
    </div>
  </section>;
}
