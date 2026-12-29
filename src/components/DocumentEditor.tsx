import {useEffect,useState} from "react";
import {Plus,Trash2,GripVertical} from "lucide-react";
import {supabase} from "@/lib/supabase";

type BlockType="paragraph"|"heading1"|"heading2"|"bullet"|"checklist"|"quote"|"code";
type Block={id:string;type:BlockType;text:string;checked?:boolean};
const makeBlock=(type:BlockType="paragraph"):Block=>({id:crypto.randomUUID(),type,text:""});
export function DocumentEditor({documentId,workspaceId,initialText}:{documentId:string;workspaceId:string|null;initialText:string}){
 const [blocks,setBlocks]=useState<Block[]>(()=>[{id:"local-first",type:"paragraph",text:initialText}]);
 const [loaded,setLoaded]=useState(false);const [dirty,setDirty]=useState(false);
 useEffect(()=>{let active=true;const load=async()=>{if(!supabase||!workspaceId){setBlocks([{id:"local-first",type:"paragraph",text:initialText}]);setDirty(false);setLoaded(true);return;}const {data,error}=await supabase.from("document_blocks").select("id,type,content,position").eq("document_id",documentId).order("position");if(!active)return;if(error){console.error("Block load failed",error);setLoaded(true);return;}if(data?.length){setBlocks(data.map((b:any)=>({id:b.id,type:b.type as BlockType,text:String(b.content?.text??""),checked:!!b.content?.checked})));setDirty(false);}else{const seed=initialText.split("\n").filter(Boolean).map((text,i)=>({id:crypto.randomUUID(),type:"paragraph" as BlockType,text,position:i}));const initial=seed.length?seed:[makeBlock()];setBlocks(initial);setDirty(false);await supabase.from("document_blocks").insert(initial.map((b,i)=>({id:b.id,document_id:documentId,type:b.type,content:{text:b.text},position:i})));}setLoaded(true);};setLoaded(false);void load();return()=>{active=false;};},[documentId,workspaceId]);
 const save=(next:Block[])=>{setBlocks(next);setDirty(true);};
 useEffect(()=>{if(!loaded||!dirty||!supabase||!workspaceId)return;const client=supabase;const timeout=window.setTimeout(async()=>{const rows=blocks.map((b,i)=>({id:b.id,document_id:documentId,type:b.type,content:{text:b.text,checked:!!b.checked},position:i,updated_at:new Date().toISOString()}));const {error}=await client.from("document_blocks").upsert(rows);if(error)console.error("Block save failed",error);else setDirty(false);},650);return()=>window.clearTimeout(timeout);},[blocks,loaded,dirty,documentId,workspaceId]);
 const update=(id:string,patch:Partial<Block>)=>void save(blocks.map(b=>b.id===id?{...b,...patch}:b));
 const add=(type:BlockType="paragraph")=>void save([...blocks,makeBlock(type)]);
 const remove=(id:string)=>void save(blocks.filter(b=>b.id!==id));
 const typeLabel=(t:BlockType)=>({paragraph:"Text",heading1:"Heading 1",heading2:"Heading 2",bullet:"Bulleted list",checklist:"Checklist",quote:"Quote",code:"Code"}[t]);
 if(!loaded)return <div className="block-loading">Loading document blocks…</div>;
 return <div className="block-editor">{blocks.map((b,i)=><div className="editor-block" key={b.id}>
  <div className="block-tools"><GripVertical size={13}/><select aria-label="Block type" value={b.type} onChange={e=>update(b.id,{type:e.target.value as BlockType})}>{(["paragraph","heading1","heading2","bullet","checklist","quote","code"] as BlockType[]).map(t=><option key={t} value={t}>{typeLabel(t)}</option>)}</select><button aria-label="Delete block" onClick={()=>remove(b.id)}><Trash2 size={13}/></button></div>
  <div className={"block-input-wrap block-"+b.type}>{b.type==="checklist"&&<input type="checkbox" checked={!!b.checked} onChange={e=>update(b.id,{checked:e.target.checked})}/>}<textarea rows={b.type==="heading1"?1:b.type==="heading2"?1:2} value={b.text} onChange={e=>update(b.id,{text:e.target.value})} placeholder={i===0?"Start writing…":"Write a block…"} /></div>
 </div>)}<div className="block-add-row"><button onClick={()=>add()}><Plus size={14}/> Add text</button><button onClick={()=>add("heading1")}>Heading</button><button onClick={()=>add("checklist")}>Checklist</button><button onClick={()=>add("bullet")}>Bullet</button><button onClick={()=>add("quote")}>Quote</button><button onClick={()=>add("code")}>Code</button></div></div>;
}