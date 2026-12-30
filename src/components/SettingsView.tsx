import {Bell, Folder, Palette, Plug, UserRound, ArrowRight, Check, ShieldCheck} from "lucide-react";

export type SettingsTab = "General" | "Appearance" | "Notifications" | "Account" | "Integrations";
export type ThemeMode = "system" | "light" | "dark";

type Props = {
  tab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  inAppEnabled: boolean;
  browserEnabled: boolean;
  emailEnabled: boolean;
  onInAppChange: (enabled: boolean) => void;
  onBrowserChange: (enabled: boolean) => void;
  onEmailChange: (enabled: boolean) => void;
  foldersExpanded: boolean;
  onFoldersExpandedChange: (expanded: boolean) => void;
  authUser: any;
  onOpenProfile: () => void;
};

function Switch({checked, onChange, label}: {checked:boolean;onChange:(value:boolean)=>void;label:string}) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={"settings-switch"+(checked?" is-on":"")} onClick={() => onChange(!checked)}><span/></button>;
}

const tabs: {name:SettingsTab;icon:any}[] = [
  {name:"General",icon:Folder},
  {name:"Appearance",icon:Palette},
  {name:"Notifications",icon:Bell},
  {name:"Account",icon:UserRound},
  {name:"Integrations",icon:Plug}
];

export function SettingsView(props: Props) {
  const {tab,onTabChange,themeMode,onThemeChange,inAppEnabled,browserEnabled,emailEnabled,onInAppChange,onBrowserChange,onEmailChange,foldersExpanded,onFoldersExpandedChange,authUser,onOpenProfile} = props;
  const provider = authUser?.app_metadata?.provider || "Google";
  return (
    <section className="settings-view">
      <div className="page-heading settings-page-heading"><div><h1>Settings</h1><p>Workspace preferences and account controls.</p></div></div>
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {tabs.map(({name,icon:Icon}) => <button type="button" key={name} className={tab===name?"active":""} onClick={() => onTabChange(name)}><Icon size={17}/>{name}</button>)}
        </nav>
        <div className="settings-content">
          {tab==="General" && <>
            <div className="settings-section-heading"><h2>Workspace</h2><p>Make the sidebar feel the way you like.</p></div>
            <div className="settings-panel">
              <div className="settings-preference"><div className="settings-preference-icon folders-preference"><Folder size={18}/></div><div className="settings-preference-copy"><b>Show folders</b><span>Keep your folder list visible in the sidebar.</span></div><Switch checked={foldersExpanded} onChange={onFoldersExpandedChange} label="Show folders in sidebar"/></div>
            </div>
          </>}
          {tab==="Appearance" && <>
            <div className="settings-section-heading"><h2>Appearance</h2><p>Choose a look for your workspace.</p></div>
            <div className="appearance-options">
              {(["system","light","dark"] as ThemeMode[]).map(mode => <button type="button" key={mode} className={"appearance-card"+(themeMode===mode?" selected":"")} onClick={() => onThemeChange(mode)}>
                <div className={"appearance-preview "+mode+"-preview"}/><b>{mode==="system"?"System":mode==="light"?"Light":"Dark"}</b><small>{mode==="system"?"Follow your device":mode==="light"?"Bright workspace":"Low-light workspace"}</small>
                {themeMode===mode&&<span className="appearance-selected"><Check size={12}/> Selected</span>}
              </button>)}
            </div>
          </>}
          {tab==="Notifications" && <>
            <div className="settings-section-heading"><h2>Notifications</h2><p>Choose what OpenCraft can notify you about.</p></div>
            <div className="settings-panel">
              <div className="settings-preference"><div className="settings-preference-icon notification-preference"><Bell size={18}/></div><div className="settings-preference-copy"><b>In-app notifications</b><span>Activity in your notification centre.</span></div><Switch checked={inAppEnabled} onChange={onInAppChange} label="In-app notifications"/></div>
              <div className="settings-panel-divider"/>
              <div className="settings-preference"><div className="settings-preference-icon notification-preference"><Bell size={18}/></div><div className="settings-preference-copy"><b>Browser notifications</b><span>Desktop alerts when this tab is open.</span></div><Switch checked={browserEnabled} onChange={onBrowserChange} label="Browser notifications"/></div>
              <div className="settings-panel-divider"/>
              <div className="settings-preference"><div className="settings-preference-icon notification-preference"><Bell size={18}/></div><div className="settings-preference-copy"><b>Email notifications</b><span>Sharing updates and task reminders.</span></div><Switch checked={emailEnabled} onChange={onEmailChange} label="Email notifications"/></div>
            </div>
          </>}
          {tab==="Account" && <>
            <div className="settings-section-heading"><h2>Account</h2><p>Your sign-in and profile details.</p></div>
            <div className="settings-panel account-summary">
              <div className="account-summary-icon"><UserRound size={21}/></div>
              <div className="account-summary-copy"><b>{authUser?.user_metadata?.full_name || authUser?.user_metadata?.name || authUser?.email?.split("@")[0] || "OpenCraft account"}</b><span>{authUser?.email || "Signed in account"}</span></div>
              <button type="button" className="settings-inline-action" onClick={onOpenProfile}>Edit profile <ArrowRight size={15}/></button>
            </div>
            <div className="settings-detail-row"><span>Sign-in provider</span><b>{provider==="google"?"Google":provider}</b></div>
            <div className="settings-detail-row"><span>Workspace access</span><b>Personal workspace</b></div>
          </>}
          {tab==="Integrations" && <>
            <div className="settings-section-heading"><h2>Integrations</h2><p>Services connected to this workspace.</p></div>
            <div className="settings-panel integration-summary">
              <div className="integration-provider-icon">G</div>
              <div className="settings-preference-copy"><b>Google sign-in</b><span>{authUser?.email || "Used to sign in to OpenCraft"}</span></div>
              <span className="integration-connected"><ShieldCheck size={14}/> Connected</span>
            </div>
            <p className="settings-footnote">Google is currently used for sign-in. Document integrations can be added here later.</p>
          </>}
        </div>
      </div>
    </section>
  );
}
