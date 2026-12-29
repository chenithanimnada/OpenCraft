import {useState, type FormEvent} from "react";
import {LockKeyhole, Mail, Sparkles} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {supabase} from "@/lib/supabase";

export function AuthScreen(){
  const [mode,setMode]=useState<"signin"|"signup">("signin");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const submit=async(e:FormEvent)=>{
    e.preventDefault();
    if(!supabase)return;
    setBusy(true);setError("");setMessage("");
    const result=mode==="signin"
      ? await supabase.auth.signInWithPassword({email,password})
      : await supabase.auth.signUp({email,password});
    setBusy(false);
    if(result.error){setError(result.error.message);return;}
    if(mode==="signup"&&!result.data.session)setMessage("Check your email to confirm your account, then sign in.");
  };
  return <div className="auth-shell"><form className="auth-card" onSubmit={submit}>
    <div className="auth-mark"><Sparkles size={22}/></div>
    <div className="eyebrow">YOUR SPACE, YOUR PACE</div>
    <h1>{mode==="signin"?"Welcome back":"Create your space"}</h1>
    <p>{mode==="signin"?"Sign in to continue to your OpenCraft workspace.":"Your private workspace will be created automatically."}</p>
    <label>Email address</label><div className="auth-input"><Mail size={16}/><Input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
    <label>Password</label><div className="auth-input"><LockKeyhole size={16}/><Input type="password" required minLength={6} autoComplete={mode==="signin"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></div>
    {error&&<div className="auth-error">{error}</div>}{message&&<div className="auth-message">{message}</div>}
    <Button type="submit" className="w-full" disabled={busy}>{busy?"Please wait…":mode==="signin"?"Sign in":"Create account"}</Button>
    <button type="button" className="auth-switch" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setError("");setMessage("");}}>{mode==="signin"?"New to OpenCraft? Create an account":"Already have an account? Sign in"}</button>
  </form></div>;
}