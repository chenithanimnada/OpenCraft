import {useState} from "react";
import type {CSSProperties, ReactNode} from "react";
import {Bell, Check, ChevronRight, Copy, FileText, Globe, Info, MoreHorizontal, Palette, Plug, Settings2, Sparkles, Tag as TagIcon, Trash2, Users, UserRound, type LucideIcon} from "lucide-react";
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator,DropdownMenuTrigger} from "@/components/ui/dropdown-menu";

export type SettingsTab =
  | "Appearance & Sound"
  | "Notifications"
  | "Assistant"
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

type Props = {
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

function Switch({checked,onChange,label}:{checked:boolean;onChange:(value:boolean)=>void;label:string}) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={"settings-switch"+(checked?" is-on":"")} onClick={()=>onChange(!checked)}><span/></button>;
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
  const {
    tab,onTabChange,themeMode,onThemeChange,accentColor,onAccentChange,
    inAppEnabled,browserEnabled,emailEnabled,onInAppChange,onBrowserChange,onEmailChange,
    authUser,onOpenProfile,onOpenConnections,onOpenTemplates,onOpenInvite,
    templateDocs,onCreateTemplate,onOpenTemplate,onUseTemplate,onDuplicateTemplate,onMoveTemplate,onDeleteTemplate,
    tagsEnabled,onTagsEnabledChange,ignoreHexTags,onIgnoreHexTagsChange,ignoreNumberTags,onIgnoreNumberTagsChange,
    ignoreList,onAddIgnoreRule,onRemoveIgnoreRule
  }=props;
  const displayName=authUser?.user_metadata?.full_name||authUser?.user_metadata?.name||authUser?.email?.split("@")[0]||"OpenCraft account";
  const provider=authUser?.app_metadata?.provider||"Google";
  const [newIgnoreRule,setNewIgnoreRule]=useState("");

  const spaceItems:[SettingsTab,LucideIcon][]=[
    ["Templates",FileText],
    ["Published Content",Globe],
    ["Tags",TagIcon],
    ["Space Settings",Settings2]
  ];
  const preferenceItems:[SettingsTab,LucideIcon][]=[
    ["Appearance & Sound",Palette],
    ["Notifications",Bell],
    ["Assistant",Sparkles],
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
          <span><b>My Space</b><small>Personal space</small></span>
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
            <SettingRow title="Push notifications" description="Allow this browser to send desktop notifications." action={<Switch checked={browserEnabled} onChange={onBrowserChange} label="Push notifications"/>}/>
            <SettingRow title="Email notifications" description="Receive workspace activity by email." action={<Switch checked={emailEnabled} onChange={onEmailChange} label="Email notifications"/>}/>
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
          <section className="craft-settings-section">
            <h3>Personal Spaces</h3>
            <div className="craft-space-list-row">
              <span className="craft-settings-space-icon">C</span>
              <span className="craft-settings-space-name"><b>My Space</b><small>Current space</small></span>
              <span className="craft-settings-current">Current</span>
            </div>
          </section>
        </>}

        {tab==="Space Settings"&&<>
          <h2>Space Settings</h2>
          <section className="craft-settings-section">
            <h3>My Space</h3>
            <SettingRow title="Space name" description="My Space" action={<span className="craft-settings-secondary">Personal</span>}/>
            <SettingRow title="Members &amp; Invites" description="Invite people to collaborate in this space." action={<button type="button" className="craft-settings-link" onClick={onOpenInvite}>Manage <ChevronRight size={14}/></button>}/>
            <SettingRow title="Tags" description="Organize documents with tags." action={<button type="button" className="craft-settings-link" onClick={()=>onTabChange("Tags")}>Open <ChevronRight size={14}/></button>}/>
            <SettingRow title="Templates" description="View templates created in this space." action={<button type="button" className="craft-settings-link" onClick={onOpenTemplates}>Open <ChevronRight size={14}/></button>}/>
          </section>
        </>}

        {tab==="Tags"&&<>
          <h2>Tags</h2>
          <p className="craft-settings-note">Changing these settings won't affect other members' settings.</p>
          <section className="craft-settings-section">
            <SettingRow title="Use Tags" description="Recognize hashtags in your documents and tasks." action={<Switch checked={tagsEnabled} onChange={onTagsEnabledChange} label="Use Tags"/>}/>
          </section>
          <section className="craft-settings-section">
            <h3>Ignore List</h3>
            <p className="craft-settings-note">Anything here stays out of your tag list, even with a hashtag.</p>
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
          <section className="craft-settings-section"><h3>Published Pages</h3><EmptyPage message="No published content."/></section>
        </>}

        {tab==="Integrations"&&<>
          <h2>Integrations</h2>
          <section className="craft-settings-section">
            <h3>Connected Services</h3>
            <EmptyPage message="No external services connected."/>
            <button type="button" className="craft-settings-link craft-settings-open-link" onClick={onOpenConnections}>Open Connections <ChevronRight size={14}/></button>
          </section>
        </>}

        {tab==="Assistant"&&<>
          <h2>Assistant</h2>
          <section className="craft-settings-section">
            <h3>Preferences</h3>
            <EmptyPage message="Assistant preferences are not connected in OpenCraft yet."/>
          </section>
        </>}

        {tab==="Advanced"&&<>
          <h2>Advanced</h2>
          <section className="craft-settings-section">
            <h3>Advanced Settings</h3>
            <EmptyPage message="No additional advanced settings are available in OpenCraft yet."/>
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
