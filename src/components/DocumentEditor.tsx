import {useEffect,useState} from "react";
import {Plus,Trash2,GripVertical} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {CollectionBlock,createCollectionData,type CollectionData} from "@/components/CollectionBlock";

type BlockType="paragraph"|"heading1"|"heading2"|"bullet"|"checklist"|"quote"|"code"|"collection";
type Block={id:string;type:BlockType;text:string;checked?:boolean;collection?:CollectionData};
type TagSuggestion={blockId:string;start:number;end:number;query:string};
type EditorProps={
 documentId:string;
 workspaceId:string|null;
 initialText:string;
 knownTags?:string[];
 onTextChange?:(documentId:string,text:string)=>void;
};
const makeBlock=(type:BlockType="paragraph"):Block=>({id:crypto.randomUUID(),type,text:type==="collection"?"Collection":"",...(type==="collection"?{collection:createCollectionData()}: {})});

export function DocumentEditor({documentId,workspaceId,initialText,knownTags=[],onTextChange}:EditorProps){
 const [blocks,setBlocks]=useState<Block[]>(()=>[{id:"local-first",type:"paragraph",text:initialText}]);
 const [loaded,setLoaded]=useState(false);
 const [dirty,setDirty]=useState(false);
 const [tagSuggestion,setTagSuggestion]=useState<TagSuggestion|null>(null);

 const detectTag=(blockId:string,text:string,cursor:number):TagSuggestion|null=>{
  const match=text.slice(0,cursor).match(/(^|[^\w#])#([A-Za-z0-9_/-]*)$/);
  if(!match)return null;
  return {blockId,start:cursor-match[2].length-1,end:cursor,query:match[2].toLowerCase()};
 };
 const suggestOptions=(query:string)=>{
  const matching=knownTags.filter(tag=>tag.startsWith(query));
  return query&&knownTags.includes(query)?[query,...matching.filter(tag=>tag!==query).slice(0,5)]:matching.slice(0,6);
 };
 const save=(next:Block[])=>{
  setBlocks(next);
  setDirty(true);
  try{localStorage.setItem("oc-blocks:"+documentId,JSON.stringify(next));}catch(error){console.warn("Local block backup failed",error);}
  onTextChange?.(documentId,next.map(block=>block.text).join("\n"));
 };
 const insertTag=(blockId:string,tag:string)=>{
  if(!tagSuggestion||tagSuggestion.blockId!==blockId)return;
  const block=blocks.find(item=>item.id===blockId);
  if(!block)return;
  const nextText=block.text.slice(0,tagSuggestion.start)+"#"+tag+" "+block.text.slice(tagSuggestion.end);
  save(blocks.map(item=>item.id===blockId?{...item,text:nextText}:item));
  setTagSuggestion(null);
 };
 const update=(id:string,patch:Partial<Block>)=>void save(blocks.map(b=>{if(b.id!==id)return b;const next={...b,...patch};if(next.type==="collection"&&!next.collection)next.collection=createCollectionData();return next;}));
 const add=(type:BlockType="paragraph")=>void save([...blocks,makeBlock(type)]);
 const remove=(id:string)=>{const next=blocks.filter(b=>b.id!==id);save(next.length?next:[makeBlock()]);};
 const typeLabel=(t:BlockType)=>({paragraph:"Text",heading1:"Heading 1",heading2:"Heading 2",bullet:"Bulleted list",checklist:"Checklist",quote:"Quote",code:"Code",collection:"Collection"}[t]);

 useEffect(()=>{
  let active=true;
  const load=async()=>{
   if(!supabase||!workspaceId){
    let local:Block[]|null=null;
    try{const saved=localStorage.getItem("oc-blocks:"+documentId);if(saved){const parsed=JSON.parse(saved);if(Array.isArray(parsed))local=parsed as Block[];}}catch(error){console.warn("Local block restore failed",error);}
    const restored=local?.length?local:[{id:"local-first",type:"paragraph" as BlockType,text:initialText}];
    setBlocks(restored);
    onTextChange?.(documentId,restored.map(block=>block.text).join("\n"));
    setDirty(false);
    setLoaded(true);
    return;
   }
   const {data,error}=await supabase.from("document_blocks").select("id,type,content,position").eq("document_id",documentId).order("position");
   if(!active)return;
   if(error){console.error("Block load failed",error);setLoaded(true);return;}
   if(data?.length){
    const loadedBlocks=data.map((b:any)=>({id:b.id,type:b.type as BlockType,text:String(b.content?.text??""),checked:!!b.content?.checked,collection:b.content?.collection as CollectionData|undefined}));
    setBlocks(loadedBlocks);
    onTextChange?.(documentId,loadedBlocks.map((block:Block)=>block.text).join("\n"));
    setDirty(false);
   }else{
    const seed=initialText.split("\n").filter(Boolean).map((text,i)=>({id:crypto.randomUUID(),type:"paragraph" as BlockType,text,position:i}));
    const initial=seed.length?seed:[makeBlock()];
    setBlocks(initial);
    onTextChange?.(documentId,initial.map(block=>block.text).join("\n"));
    setDirty(false);
    await supabase.from("document_blocks").insert(initial.map((b,i)=>({id:b.id,document_id:documentId,type:b.type,content:{text:b.text},position:i})));
   }
   setLoaded(true);
  };
  setLoaded(false);
  setDirty(false);
  setTagSuggestion(null);
  void load();
  return()=>{active=false;};
 },[documentId,workspaceId,onTextChange]);

 useEffect(()=>{
  if(!loaded||!dirty||!supabase||!workspaceId)return;
  const client=supabase;
  const timeout=window.setTimeout(async()=>{
   const rows=blocks.map((b,i)=>({id:b.id,document_id:documentId,type:b.type,content:{text:b.text,checked:!!b.checked,...(b.collection?{collection:b.collection}:{})},position:i,updated_at:new Date().toISOString()}));
   const ids=rows.map(b=>b.id);
   const deletion=ids.length?client.from("document_blocks").delete().eq("document_id",documentId).not("id","in",`(${ids.join(",")})`):client.from("document_blocks").delete().eq("document_id",documentId);
   const {error:deleteError}=await deletion;
   if(deleteError){console.error("Block deletion failed",deleteError);return;}
   if(rows.length){const {error}=await client.from("document_blocks").upsert(rows);if(error){console.error("Block save failed",error);return;}}
   setDirty(false);
  },650);
  return()=>window.clearTimeout(timeout);
 },[blocks,loaded,dirty,documentId,workspaceId]);

 if(!loaded)return <div className="block-loading">Loading document blocks…</div>;
 return <div className="block-editor">
  {blocks.map((b,i)=><div className="editor-block" key={b.id}>
   <div className="block-tools"><GripVertical size={13}/><select aria-label="Block type" value={b.type} onChange={e=>update(b.id,{type:e.target.value as BlockType})}>{(["paragraph","heading1","heading2","bullet","checklist","quote","code","collection"] as BlockType[]).map(t=><option key={t} value={t}>{typeLabel(t)}</option>)}</select><button aria-label="Delete block" onClick={()=>remove(b.id)}><Trash2 size={13}/></button></div>
   {b.type==="collection"?<CollectionBlock value={b.collection??createCollectionData()} onChange={collection=>update(b.id,{collection})}/>:<div className={"block-input-wrap block-"+b.type}>
    {b.type==="checklist"&&<input type="checkbox" checked={!!b.checked} onChange={e=>update(b.id,{checked:e.target.checked})}/>}
    <textarea rows={b.type==="heading1"?1:b.type==="heading2"?1:2} value={b.text}
      onChange={e=>{update(b.id,{text:e.target.value});setTagSuggestion(detectTag(b.id,e.target.value,e.target.selectionStart));}}
      onClick={e=>setTagSuggestion(detectTag(b.id,e.currentTarget.value,e.currentTarget.selectionStart))}
      onKeyUp={e=>{if(e.key!=="Enter"&&e.key!=="Tab"&&e.key!=="Escape")setTagSuggestion(detectTag(b.id,e.currentTarget.value,e.currentTarget.selectionStart));}}
      onKeyDown={e=>{if(e.key==="Escape"){setTagSuggestion(null);return;}if(e.key==="Enter"&&["/collection","/gallery","/kanban"].includes(b.text.trim())){e.preventDefault();const command=b.text.trim();update(b.id,{type:"collection",text:"Collection",collection:createCollectionData(command==="/gallery"?"gallery":command==="/kanban"?"kanban":"table")});setTagSuggestion(null);return;}if((e.key==="Enter"||e.key==="Tab")&&tagSuggestion?.blockId===b.id){const options=suggestOptions(tagSuggestion.query);const chosen=options[0]||tagSuggestion.query;if(chosen){e.preventDefault();insertTag(b.id,chosen);}}}}
      placeholder={i===0?"Start writing…":"Write a block…"} />
    {tagSuggestion?.blockId===b.id&&<div className="tag-suggestions">
      {suggestOptions(tagSuggestion.query).map(tag=><button type="button" key={tag} onMouseDown={event=>event.preventDefault()} onClick={()=>insertTag(b.id,tag)}>#{tag}</button>)}
      {tagSuggestion.query&&!knownTags.includes(tagSuggestion.query)&&<button type="button" className="tag-suggestion-create" onMouseDown={event=>event.preventDefault()} onClick={()=>insertTag(b.id,tagSuggestion.query)}>Create #{tagSuggestion.query}</button>}
    </div>}
   </div>}
  </div>)}
  <div className="block-add-row"><button onClick={()=>add()}><Plus size={14}/> Add text</button><button onClick={()=>add("heading1")}>Heading</button><button onClick={()=>add("checklist")}>Checklist</button><button onClick={()=>add("bullet")}>Bullet</button><button onClick={()=>add("quote")}>Quote</button><button onClick={()=>add("code")}>Code</button><button onClick={()=>add("collection")}>Collection</button></div>
 </div>;
}
