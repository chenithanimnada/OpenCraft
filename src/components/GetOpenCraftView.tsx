import {useState} from "react";
import {ArrowRight,BookOpen,Check,Cloud,Copy,ExternalLink,Globe,Monitor,Package,Smartphone,Terminal} from "lucide-react";
const REPOSITORY="https://github.com/chenithanimnada/OpenCraft";
const SELF_HOST_PROMPT=String.raw`You are my OpenCraft self-hosting and deployment engineer.

SOURCE REPOSITORY
https://github.com/chenithanimnada/OpenCraft

I have connected my GitHub, Supabase and Cloudflare accounts to you. Set up a separate OpenCraft installation for me. Do not modify the upstream repository or use the creator's production database.

GOAL
Create my own copy of OpenCraft in my GitHub account, provision my own backend, deploy the web app to my Cloudflare account, and give me a working server URL plus a repeatable update/deploy workflow.

REQUIRED STEPS
1. Inspect the upstream repository, package scripts, Wrangler configuration, Supabase migrations, environment example and deployment workflow. Check the latest main branch.
2. Create a new repository under my GitHub account called OpenCraft. Copy the source and history where practical, keep the MIT license and preserve the upstream remote/reference so I can pull future updates.
3. Create a new Supabase project owned by me. Choose a suitable region. Apply every migration in the repository in filename order. Verify the tables, RLS policies, functions and storage buckets the app requires.
4. Configure the frontend with VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Configure the Cloudflare Worker variables required by worker/index.ts. Use a publishable/anon key only in the browser. Never expose a Supabase service-role key or Cloudflare API token in frontend code, commits, public build output or logs.
5. Deploy the built web app to my Cloudflare Worker using the repository's wrangler.jsonc and static-assets setup. Give it a unique workers.dev hostname; optionally connect a custom domain if I own one and DNS can be safely configured.
6. Configure GitHub Actions for repeatable main-branch builds and deployments. Store scoped credentials as repository secrets. Do not ask me to paste secrets into chat or commit them.
7. Build and deploy. Test the public home page, /health endpoint, authentication screen, sign-in/sign-up, document save/load and one task save/load. Check logs and fix errors.
8. Give me the real GitHub repository URL, Supabase project URL, Cloudflare app URL, custom-domain status, required secret names, update procedure and backup/export procedure.

SAFETY
- Create resources only in my accounts. Ask before creating billable resources or changing DNS.
- Preserve unrelated Cloudflare Workers and Supabase projects; do not delete or overwrite them.
- Inspect the actual migrations and scripts; do not invent schema, endpoints or secrets.
- Keep authentication and RLS enabled. Never bypass RLS to make the app work.
- Keep my installation and data separate from the upstream demo and other users.

CLOUDFLARE-ONLY
The current source uses Supabase Auth and Postgres. Do not claim a Cloudflare-only deployment is supported unless you have actually ported and tested the backend using Cloudflare services (for example D1 and a suitable authentication/session implementation). If I ask for Cloudflare-only, first prepare a migration plan and explain feature gaps, then ask before replacing the Supabase backend. For this setup use my own Supabase project plus my own Cloudflare Worker.

When finished, give me actual URLs and verification results, not just a plan.`;
export function GetOpenCraftView({standalone=false}:{standalone?:boolean}){
 const [copied,setCopied]=useState(false),[copyError,setCopyError]=useState("");
 const copyPrompt=async()=>{try{await navigator.clipboard.writeText(SELF_HOST_PROMPT);setCopied(true);setCopyError("");window.setTimeout(()=>setCopied(false),2000);}catch{setCopyError("Clipboard access was blocked. Select and copy the prompt below.");}};
 return <main className={"get-opencraft-page"+(standalone?" standalone":"")}>
  <div className="get-opencraft-hero"><span className="get-opencraft-kicker">OPEN SOURCE · SELF-HOSTED</span><h1>Get OpenCraft.</h1><p>Your workspace. Your server. Your data. Run OpenCraft on your own infrastructure, then connect desktop and Android clients to that instance.</p><div className="get-opencraft-actions"><a href={REPOSITORY} target="_blank" rel="noreferrer"><BookOpen size={15}/> Source repository <ExternalLink size={13}/></a><a href={REPOSITORY+"/releases"} target="_blank" rel="noreferrer"><Package size={15}/> Releases <ExternalLink size={13}/></a></div></div>
  <section className="get-opencraft-platforms">
   <article><span><Monitor size={18}/></span><div><h2>Windows desktop</h2><p>Install the separate desktop client and connect it to any OpenCraft server you control.</p><a href={REPOSITORY+"/actions/workflows/desktop.yml"} target="_blank" rel="noreferrer">Windows builds <ArrowRight size={13}/></a></div><small>Preview</small></article>
   <article><span><Smartphone size={18}/></span><div><h2>Android</h2><p>Install the independent Android app, enter your server address and sign in to that instance.</p><a href={REPOSITORY+"/actions/workflows/android.yml"} target="_blank" rel="noreferrer">APK builds <ArrowRight size={13}/></a></div><small>Preview</small></article>
   <article><span><Globe size={18}/></span><div><h2>Web app</h2><p>Use OpenCraft in your browser, hosted on your Cloudflare Worker or custom domain.</p><a href={REPOSITORY} target="_blank" rel="noreferrer">Source and setup <ArrowRight size={13}/></a></div><small>Available</small></article>
  </section>
  <section className="get-opencraft-hosting"><div><span className="get-opencraft-section-icon"><Cloud size={17}/></span><div><h2>Host your own instance</h2><p>The supported setup today is one Cloudflare Worker plus your own Supabase project. Each installation has independent accounts, auth settings and workspace data.</p><div className="get-opencraft-steps"><div><b>01</b><span><strong>Copy the repository</strong><small>Creates a repository under your GitHub account.</small></span></div><div><b>02</b><span><strong>Create your backend</strong><small>Your Supabase project holds accounts and workspace data.</small></span></div><div><b>03</b><span><strong>Deploy to Cloudflare</strong><small>Your Worker serves the web app on your own hostname.</small></span></div></div></div></div>
   <aside className="get-opencraft-requirements"><h3>What you need</h3><p><Check size={14}/> GitHub account</p><p><Check size={14}/> Cloudflare account</p><p><Check size={14}/> Supabase account</p><p className="get-opencraft-note">Cloudflare-only hosting is not supported yet: this version uses Supabase Auth and Postgres.</p></aside>
  </section>
  <section className="get-opencraft-prompt"><div className="get-opencraft-prompt-heading"><div><span className="get-opencraft-section-icon"><Terminal size={17}/></span><div><h2>Set it up with an AI agent</h2><p>Connect GitHub, Supabase and Cloudflare to ChatGPT or your coding agent, then paste this prompt.</p></div></div><button type="button" onClick={()=>void copyPrompt()}>{copied?<Check size={14}/>:<Copy size={14}/>} {copied?"Copied":"Copy setup prompt"}</button></div>
   <div className="get-opencraft-prompt-steps"><span>1. Connect GitHub</span><span>2. Connect Supabase</span><span>3. Connect Cloudflare</span><span>4. Paste the prompt</span></div>
   {copyError&&<p className="get-opencraft-copy-error" role="alert">{copyError}</p>}
   <textarea className="get-opencraft-prompt-text" readOnly value={SELF_HOST_PROMPT} rows={17} aria-label="OpenCraft self-hosting prompt"/>
  </section>
  <section className="get-opencraft-server-note"><h2>One server per installation</h2><p>Desktop and Android ask for your OpenCraft server URL when first opened. Authentication, documents and tasks then belong to that server. Cloudflare is the hosting provider, not a universal user identity provider.</p></section>
  <footer className="get-opencraft-footer">OpenCraft is open source. Self-host it, inspect it, modify it and keep your data under your control.</footer>
 </main>;
}
