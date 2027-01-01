import {useMemo,useState} from "react";
import {ArrowRight,BrainCircuit,Cpu,Layers3,Network,Play,RotateCcw,Sparkles} from "lucide-react";

const DEFAULT_PROMPT = "A language model learns patterns in text and predicts what comes next.";
const splitIntoTeachingTokens = (value:string) => value.match(/[A-Za-z]+(?:['’][A-Za-z]+)?|\d+(?:[.,]\d+)*|[^\s]/g) ?? [];
function hashText(value:string){
  let hash=2166136261;
  for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return hash>>>0;
}
function teachingTokenId(token:string,index:number){return hashText(token+"|"+index)%32000;}
function softmax(values:number[],temperature:number){
  const safeTemperature=Math.max(.1,temperature);
  const scaled=values.map(value=>value/safeTemperature);
  const max=Math.max(...scaled);
  const exps=scaled.map(value=>Math.exp(value-max));
  const total=exps.reduce((sum,value)=>sum+value,0)||1;
  return exps.map(value=>value/total);
}
const nextTokenCandidates=[" the"," a"," model"," next"," token"," is"," because"," and"];

export function LLMLab(){
  const [prompt,setPrompt]=useState(DEFAULT_PROMPT);
  const [focusedToken,setFocusedToken]=useState<number|null>(null);
  const [temperature,setTemperature]=useState(0.7);
  const [generated,setGenerated]=useState("");
  const [showDetails,setShowDetails]=useState(false);
  const tokens=useMemo(()=>splitIntoTeachingTokens(prompt).slice(0,16),[prompt]);
  const focusIndex=Math.min(focusedToken??Math.max(0,tokens.length-1),Math.max(0,tokens.length-1));
  const attention=useMemo(()=>{
    if(!tokens.length)return [];
    const selected=tokens[focusIndex]??"";
    const logits=tokens.map((token,index)=>{
      const similarity=(hashText(selected+"|"+token)%1000)/1000;
      return similarity*2.2-Math.abs(index-focusIndex)*.28;
    });
    return softmax(logits,1);
  },[tokens,focusIndex]);
  const vector=useMemo(()=>{
    const token=tokens[focusIndex]??"";
    return Array.from({length:8},(_,index)=>{
      const raw=(hashText(token+"|dimension|"+index)%2001)/1000-1;
      return Math.round(raw*100)/100;
    });
  },[tokens,focusIndex]);
  const candidates=useMemo(()=>{
    const context=prompt+" "+generated;
    const logits=nextTokenCandidates.map((candidate,index)=>{
      const seed=(hashText(context+"|"+candidate)%1000)/1000;
      return Math.sin(seed*6.28+index*.73)*1.15+(index===0?.3:0)-index*.035;
    });
    const probabilities=softmax(logits,temperature);
    return nextTokenCandidates.map((token,index)=>({token,probability:probabilities[index]})).sort((a,b)=>b.probability-a.probability);
  },[prompt,generated,temperature]);
  const selectNext=(token:string)=>setGenerated(value=>value+token);
  const reset=()=>{setGenerated("");setFocusedToken(null);};
  const visibleTokens=tokens.length?tokens:["Your"," text"," appears"," here"];
  const best=candidates[0];

  return <section className="llm-lab">
    <header className="llm-lab-hero">
      <div className="llm-lab-kicker"><BrainCircuit size={15}/> THE LLM LAB</div>
      <div className="llm-lab-heading-row">
        <div><h1>Inside a language model</h1><p>Explore how text becomes numbers, how attention mixes information, and how a model chooses its next token.</p></div>
        <span className="llm-simulation-tag">Interactive teaching simulation</span>
      </div>
    </header>

    <section className="llm-prompt-panel">
      <label htmlFor="llm-prompt">Start with some text</label>
      <textarea id="llm-prompt" value={prompt} maxLength={600} onChange={event=>{setPrompt(event.target.value);reset();}} placeholder="Type a sentence to explore…"/>
      <div className="llm-prompt-footer"><span>{tokens.length} approximate tokens · first 16 shown</span><button type="button" onClick={()=>{setPrompt(DEFAULT_PROMPT);reset();}}><RotateCcw size={13}/> Restore example</button></div>
    </section>

    <div className="llm-section-heading"><div><span>01 — 02</span><h2>From text to representations</h2></div><p>Click a token to inspect it through the next stages.</p></div>
    <div className="llm-lab-grid">
      <article className="llm-stage-card llm-token-stage">
        <div className="llm-stage-heading"><span className="llm-stage-number">01</span><div><h3>Tokenization</h3><small>Text → token IDs</small></div></div>
        <p className="llm-stage-explainer">The tokenizer splits text into pieces called tokens. A token can be a whole word, part of a word, a number, or punctuation.</p>
        <div className="llm-token-list">{visibleTokens.map((token,index)=><button type="button" key={index} onClick={()=>setFocusedToken(index)} className={index===focusIndex?"selected":""}><span>{token}</span><small>{tokens.length?"ID "+teachingTokenId(token,index):"—"}</small></button>)}</div>
        <div className="llm-stage-footnote">Teaching approximation: this uses word-like pieces, not the exact tokenizer or token IDs of your selected model.</div>
      </article>

      <article className="llm-stage-card">
        <div className="llm-stage-heading"><span className="llm-stage-number">02</span><div><h3>Embeddings</h3><small>Token ID → vector</small></div></div>
        <p className="llm-stage-explainer">Each token is looked up as a learned list of numbers. These vectors let neural-network layers process language mathematically.</p>
        <div className="llm-inspected-token">Selected token <b>{tokens[focusIndex]??"—"}</b></div>
        <div className="llm-vector-bars">{vector.map((value,index)=><div className="llm-vector-row" key={index}><small>{String(index+1).padStart(2,"0")}</small><div><i style={{width:(Math.abs(value)*100)+"%"}}/></div><code>{value.toFixed(2)}</code></div>)}</div>
        <div className="llm-stage-footnote">Illustrative vector values, not the private embedding weights of a real model.</div>
      </article>

      <article className="llm-stage-card llm-attention-stage">
        <div className="llm-stage-heading"><span className="llm-stage-number">03</span><div><h3>Self-attention</h3><small>Tokens exchange context</small></div></div>
        <p className="llm-stage-explainer">Query, key, and value projections help each token decide which other tokens are useful context. Attention weights are normalized with softmax.</p>
        <div className="llm-inspected-token">Looking from <b>{tokens[focusIndex]??"—"}</b> to the other tokens</div>
        <div className="llm-attention-list">{tokens.map((token,index)=><div className="llm-attention-row" key={index}><span>{token}</span><div><i style={{width:((attention[index]??0)*100)+"%"}}/></div><code>{((attention[index]??0)*100).toFixed(1)}%</code></div>)}</div>
        <div className="llm-stage-footnote">The shape is illustrative. Real attention is computed across multiple heads and layers.</div>
      </article>

      <article className="llm-stage-card llm-transformer-stage">
        <div className="llm-stage-heading"><span className="llm-stage-number">04</span><div><h3>Transformer layers</h3><small>Repeated processing blocks</small></div></div>
        <p className="llm-stage-explainer">A transformer block updates token representations using attention and a feed-forward network. Residual connections and normalization help information and gradients flow.</p>
        <div className="llm-layer-flow">
          <div><Network size={15}/><span>Input representations</span></div><ArrowRight size={14}/>
          <div><Layers3 size={15}/><span>Attention + feed-forward</span></div><ArrowRight size={14}/>
          <div><Cpu size={15}/><span>Updated representations</span></div>
        </div>
        <div className="llm-repeat-layers"><span/> <span/> <span/> <span/> <b>… repeated many times</b></div>
        <button type="button" className="llm-details-toggle" onClick={()=>setShowDetails(value=>!value)}>{showDetails?"Hide":"Show"} the technical details</button>
        {showDetails&&<div className="llm-technical-note"><b>At a high level:</b> attention forms Q, K and V projections, scores queries against keys, scales and softmaxes those scores, then mixes value vectors. A position-wise feed-forward network transforms each position. Residual additions and normalization are used around these sublayers. Exact ordering depends on the architecture.</div>}
      </article>
    </div>

    <section className="llm-next-token-panel">
      <div className="llm-next-token-heading"><div><span>05 — GENERATION</span><h2>Predict the next token</h2><p>The model produces scores (logits), converts them into probabilities, then a decoding rule selects a token.</p></div><span className="llm-probability-icon"><Sparkles size={18}/></span></div>
      <div className="llm-temperature-row"><label htmlFor="llm-temperature">Temperature <b>{temperature.toFixed(1)}</b></label><input id="llm-temperature" type="range" min="0.2" max="1.8" step="0.1" value={temperature} onChange={event=>setTemperature(Number(event.target.value))}/><small>Lower = more focused · Higher = more varied</small></div>
      <div className="llm-candidate-list">{candidates.map((candidate,index)=><button type="button" key={candidate.token} onClick={()=>selectNext(candidate.token)} className={index===0?"top-candidate":""}><span>{candidate.token.trim()}</span><div><i style={{width:(candidate.probability*100)+"%"}}/></div><b>{(candidate.probability*100).toFixed(1)}%</b></button>)}</div>
      <div className="llm-generation-result"><div><small>GENERATED CONTINUATION</small><p>{prompt}{generated||<span className="llm-cursor">▍</span>}</p></div><button type="button" onClick={()=>selectNext(best?.token??" the")}><Play size={14}/> Generate next token</button></div>
      <div className="llm-stage-footnote">The probability chart is generated by a small deterministic teaching model, not by NVIDIA NIM or another trained LLM. Temperature and softmax are demonstrated mathematically.</div>
    </section>

    <footer className="llm-lab-disclaimer">A real LLM does not look up meanings like a dictionary. It processes token representations through many learned layers and predicts a distribution for the next token. This Lab shows the main ideas, not the exact hidden calculations of a hosted model.</footer>
  </section>;
}
