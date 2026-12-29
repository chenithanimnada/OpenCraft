import {useState} from "react";
import {ArrowUpRight,Check,FileText,Moon,Sparkles,Sun} from "lucide-react";
import {Button} from "@/components/ui/button";
import {supabase} from "@/lib/supabase";
import {BrandMark} from "@/components/BrandMark";

type AuthScreenProps={dark:boolean;onToggleTheme:()=>void};

export function AuthScreen({dark,onToggleTheme}:AuthScreenProps){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const signInWithGoogle=async()=>{
    if(!supabase)return;
    setBusy(true);setError("");
    const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin}});
    if(error){setError(error.message);setBusy(false);}
  };
  return <div className={"auth-shell auth-redesign "+(dark?"auth-dark":"")}>
    <div className="auth-orbit auth-orbit-one"/><div className="auth-orbit auth-orbit-two"/>
    <header className="auth-brand"><BrandMark className="auth-brand-mark" /><span>opencraft</span><span className="auth-brand-caption">A quieter place to think</span><button type="button" className="icon-button theme-toggle" onClick={onToggleTheme} aria-label={dark?"Switch to light mode":"Switch to dark mode"} title={dark?"Switch to light mode":"Switch to dark mode"}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button></header>
    <main className="auth-stage">
      <section className="auth-story">
        <div className="auth-story-copy"><span className="auth-kicker"><Sparkles size={13}/> YOUR SPACE, YOUR PACE</span>
          <h1>Make space<br/>for <em>what matters.</em></h1>
          <p>Ideas, plans, notes and everything in between — all in a space that feels like yours.</p>
          <div className="auth-proof"><span><Check size={13}/> Thoughtful by design</span><span><Check size={13}/> Yours across devices</span></div>
        </div>
        <div className="auth-showcase" aria-hidden="true">
          <div className="showcase-glow"/>
          <div className="showcase-note showcase-note-back"><span className="showcase-label">A LITTLE INSPIRATION</span><b>Collect the moments<br/>that move you.</b><i/><i/><i/></div>
          <div className="showcase-note showcase-note-front"><div className="showcase-note-top"><span><FileText size={13}/> TODAY'S NOTE</span><span>•••</span></div><h3>Ideas worth<br/>keeping ✳</h3><p>Good things begin as small thoughts. Give them somewhere to grow.</p><div className="showcase-note-foot"><span>Personal</span><span>Just now</span></div></div>
          <div className="showcase-float"><span className="float-dot"/> Everything in its place <ArrowUpRight size={13}/></div>
          <div className="showcase-orb">✳</div>
        </div>
      </section>
      <section className="auth-panel-wrap"><div className="auth-card auth-glass-card">
        <div className="auth-card-top"><BrandMark className="auth-mini-mark" /><span className="auth-step">GET STARTED <span>01 / 01</span></span></div>
        <div className="auth-card-heading"><span className="auth-card-eyebrow">WELCOME TO OPENCRAFT</span><h2>Your next idea<br/>starts here.</h2><p>Sign in or create your workspace with Google.</p></div>
        <Button type="button" variant="outline" className="auth-google-button" onClick={signInWithGoogle} disabled={busy||!supabase}>
          <svg aria-hidden="true" viewBox="0 0 48 48" className="google-mark"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.75 7.18l7.73 6C44.42 38.03 46.98 31.95 46.98 24.55Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.2A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.45-4.88 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>
          {busy?"Connecting to Google…":"Continue with Google"} <ArrowUpRight className="auth-button-arrow" size={15}/>
        </Button>
        {error&&<div className="auth-error" role="alert">{error}</div>}
        <div className="auth-secure"><span/><b>PRIVATE BY DEFAULT</b><span/></div>
        <p className="auth-footnote">Google securely verifies your identity. No email-and-password account needed.</p>
        <div className="auth-card-bottom"><span>OpenCraft</span><span>Made for your thoughts <Sparkles size={11}/></span></div>
      </div></section>
    </main>
    <footer className="auth-footer"><span>© OpenCraft</span><span>A little more room to think.</span><span>Lightweight. Open source. Yours.</span></footer>
  </div>;
}
