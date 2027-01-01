import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowDown,ArrowUp,Plus,Trash2,GripVertical} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {CollectionBlock,createCollectionData,type CollectionData} from "@/components/CollectionBlock";

type BlockType="paragraph"|"heading1"|"heading2"|"bullet"|"numbered"|"checklist"|"quote"|"code"|"collection"|"divider"|"image";
type TextMarks={bold?:boolean;italic?:boolean;underline?:boolean};
type Block={id:string;type:BlockType;text:string;checked?:boolean;collection?:CollectionData;marks?:TextMarks;alignment?:"left"|"center"|"right";imageUrl?:string;imageAlt?:string};
type TagSuggestion={blockId:string;start:number;end:number;query:string};
type SlashSuggestion={blockId:string;query:string};
type SlashCommand={key:string;label:string;description:string;type:BlockType;collectionType?:"table"|"gallery"|"kanban"};
type FocusRequest={id:string;caret:number};
type ExternalCommand={id:string;action:"insert"|"format"|"insertText";value:string};
type EditorProps={documentId:string;workspaceId:string|null;initialText:string;knownTags?:string[];onTextChange?:(documentId:string,text:string)=>void;externalCommand?:ExternalCommand|null;};
const slashCommands:SlashCommand[]=[
 {key:"text",label:"Text",description:"Start a paragraph",type:"paragraph"},
 {key:"h1",label:"Heading 1",description:"Large section heading",type:"heading1"},
 {key:"h2",label:"Heading 2",description:"Medium section heading",type:"heading2"},
 {key:"todo",label:"Checklist",description:"A task with a checkbox",type:"checklist"},
 {key:"bullet",label:"Bulleted list",description:"A bulleted list item",type:"bullet"},
 {key:"numbered",label:"Numbered list",description:"An ordered list item",type:"numbered"},
 {key:"quote",label:"Quote",description:"A quotation or callout",type:"quote"},
 {key:"code",label:"Code block",description:"Monospaced code",type:"code"},
 {key:"image",label:"Image",description:"Embed an image from a URL",type:"image"},
 {key:"divider",label:"Divider",description:"Separate sections",type:"divider"},
 {key:"table",label:"Table",description:"Structured rows and columns",type:"collection",collectionType:"table"},
 {key:"gallery",label:"Gallery",description:"Visual collection",type:"collection",collectionType:"gallery"},
 {key:"kanban",label:"Kanban",description:"Board grouped by status",type:"collection",collectionType:"kanban"}
];
const blockTypes:BlockType[]=["paragraph","heading1","heading2","checklist","bullet","numbered","quote","code","image","divider","collection"];
const makeBlock=(type:BlockType="paragraph"):Block=>({id:crypto.randomUUID(),type,text:type==="collection"?"Collection":"",...(type==="collection"?{collection:createCollectionData()}:{}),...(type==="image"?{imageUrl:"",imageAlt:""}:{})});
function isSafeImageUrl(value:string){try{const parsed=new URL(value);return parsed.protocol==="https:"||parsed.protocol==="http:";}catch{return false;}}
function numberedOrdinal(blocks:Block[],index:number){let count=1;for(let i=index-1;i>=0&&blocks[i].type==="numbered";i--)count++;return count;}

export function DocumentEditor({documentId,workspaceId,initialText,knownTags=[],onTextChange,externalCommand}:EditorProps){
 const [blocks,setBlocks]=useState<Block[]>(()=>[{id:"local-first",type:"paragraph",text:initialText}]);
 const [loaded,setLoaded]=useState(false),[dirty,setDirty]=useState(false);
 const [saveStatus,setSaveStatus]=useState<"local"|"saving"|"saved"|"error">("local");
 const [saveError,setSaveError]=useState("");
 const [retryCount,setRetryCount]=useState(0);
 const saveVersion=useRef(0);
 const [tagSuggestion,setTagSuggestion]=useState<TagSuggestion|null>(null),[slashSuggestion,setSlashSuggestion]=useState<SlashSuggestion|null>(null);
 const [slashIndex,setSlashIndex]=useState(0),[focusRequest,setFocusRequest]=useState<FocusRequest|null>(null),[focusedBlockId,setFocusedBlockId]=useState<string|null>(null);
 const lastCommandId=useRef<string|null>(null);

 const detectTag=(blockId:string,text:string,cursor:number):TagSuggestion|null=>{const match=text.slice(0,cursor).match(/(^|[^\w#])#([A-Za-z0-9_/-]*)$/);if(!match)return null;return {blockId,start:cursor-match[2].length-1,end:cursor,query:match[2].toLowerCase()};};
 const detectSlash=(blockId:string,text:string,cursor:number):SlashSuggestion|null=>{if(cursor!==text.length)return null;const match=text.match(/^\/([a-z]*)$/i);if(!match)return null;return {blockId,query:match[1].toLowerCase()};};
 const suggestOptions=(query:string)=>{const matching=knownTags.filter(tag=>tag.startsWith(query));return query&&knownTags.includes(query)?[query,...matching.filter(tag=>tag!==query).slice(0,5)]:matching.slice(0,6);};
 const slashOptions=(query:string)=>slashCommands.filter(command=>(command.key+" "+command.label+" "+command.description).toLowerCase().includes(query));
 const save=(next:Block[])=>{setBlocks(next);setDirty(true);saveVersion.current+=1;try{localStorage.setItem("oc-blocks:"+documentId,JSON.stringify(next));setSaveError("");setSaveStatus(supabase&&workspaceId?"saving":"local");}catch(error){console.warn("Local block backup failed",error);setSaveStatus("error");setSaveError("Could not create a local recovery copy. Check browser storage space and permissions.");}onTextChange?.(documentId,next.map(block=>block.text).join("\n"));};
 const insertTag=(blockId:string,tag:string)=>{if(!tagSuggestion||tagSuggestion.blockId!==blockId)return;const block=blocks.find(item=>item.id===blockId);if(!block)return;const nextText=block.text.slice(0,tagSuggestion.start)+"#"+tag+" "+block.text.slice(tagSuggestion.end);save(blocks.map(item=>item.id===blockId?{...item,text:nextText}:item));setTagSuggestion(null);};
 const update=(id:string,patch:Partial<Block>)=>void save(blocks.map(b=>{if(b.id!==id)return b;const next={...b,...patch};if(next.type==="collection"&&!next.collection)next.collection=createCollectionData();return next;}));
 const add=(type:BlockType="paragraph")=>{const next=makeBlock(type);save([...blocks,next]);setFocusedBlockId(next.id);if(type!=="image"&&type!=="divider"&&type!=="collection")setFocusRequest({id:next.id,caret:0});};
 const applyFormat=(value:string)=>{
  const targetId=focusedBlockId&&blocks.some(block=>block.id===focusedBlockId)?focusedBlockId:blocks[blocks.length-1]?.id;
  if(!targetId)return;
  const target=blocks.find(block=>block.id===targetId);if(!target)return;
  if(["paragraph","heading1","heading2","bullet","numbered","checklist","quote","code"].includes(value)){update(targetId,{type:value as BlockType});return;}
  if(value==="alignment"){
   const currentAlignment=target.alignment??"left";const alignment=currentAlignment==="left"?"center":currentAlignment==="center"?"right":"left";
   update(targetId,{alignment});return;
  }
  const key=value as keyof TextMarks;
  if(key==="bold"||key==="italic"||key==="underline")update(targetId,{marks:{...target.marks,[key]:!target.marks?.[key]}});
 };
 const move=(id:string,direction:-1|1)=>{const index=blocks.findIndex(block=>block.id===id),target=index+direction;if(index<0||target<0||target>=blocks.length)return;const next=[...blocks];[next[index],next[target]]=[next[target],next[index]];save(next);};
 const remove=(id:string)=>{const index=blocks.findIndex(block=>block.id===id),next=blocks.filter(block=>block.id!==id);if(!next.length){const empty=makeBlock();save([empty]);setFocusRequest({id:empty.id,caret:0});return;}save(next);const target=next[Math.max(0,index-1)];setFocusRequest({id:target.id,caret:target.text.length});};
 const splitBlock=(id:string,text:string,caret:number)=>{const index=blocks.findIndex(block=>block.id===id),block=blocks[index];if(!block)return;const left=text.slice(0,caret),right=text.slice(caret),nextType:BlockType=block.type==="heading1"||block.type==="heading2"?"paragraph":block.type;const nextBlock=makeBlock(nextType);nextBlock.text=right;const next=[...blocks];next.splice(index,1,{...block,text:left},nextBlock);save(next);setTagSuggestion(null);setSlashSuggestion(null);setFocusedBlockId(nextBlock.id);setFocusRequest({id:nextBlock.id,caret:0});};
 const applySlashCommand=(blockId:string,command:SlashCommand)=>{if(command.type==="collection")update(blockId,{type:"collection",text:"Collection",collection:createCollectionData(command.collectionType)});else if(command.type==="image")update(blockId,{type:"image",text:"",imageUrl:"",imageAlt:""});else update(blockId,{type:command.type,text:"",checked:false,collection:undefined});setSlashSuggestion(null);setTagSuggestion(null);setSlashIndex(0);setFocusedBlockId(blockId);};

 useEffect(()=>{if(!focusRequest)return;const field=document.querySelector<HTMLTextAreaElement>(`textarea[data-block-id="${focusRequest.id}"]`);if(field){field.focus();field.setSelectionRange(focusRequest.caret,focusRequest.caret);}setFocusRequest(null);},[blocks,focusRequest]);
 useEffect(()=>{
  if(!externalCommand||!loaded||lastCommandId.current===externalCommand.id)return;
  lastCommandId.current=externalCommand.id;
  if(externalCommand.action==="insert")add(externalCommand.value as BlockType);else if(externalCommand.action==="insertText"){const block=makeBlock("paragraph");block.text=externalCommand.value.trim();if(block.text){save([...blocks,block]);setFocusRequest({id:block.id,caret:block.text.length});setFocusedBlockId(block.id);}}else applyFormat(externalCommand.value);
 },[externalCommand,loaded]);
 useEffect(()=>{
  let active=true;
  const load=async()=>{
   if(!supabase||!workspaceId){let local:Block[]|null=null;try{const saved=localStorage.getItem("oc-blocks:"+documentId);if(saved){const parsed=JSON.parse(saved);if(Array.isArray(parsed))local=parsed as Block[];}}catch(error){console.warn("Local block restore failed",error);}const restored=local?.length?local:[{id:"local-first",type:"paragraph" as BlockType,text:initialText}];setBlocks(restored);onTextChange?.(documentId,restored.map(block=>block.text).join("\n"));setDirty(false);setLoaded(true);return;}
   const {data,error}=await supabase.from("document_blocks").select("id,type,content,position").eq("document_id",documentId).order("position");
   if(!active)return;if(error){console.error("Block load failed",error);setLoaded(true);return;}
   if(data?.length){const loadedBlocks=data.map((b:any)=>({id:b.id,type:b.type as BlockType,text:String(b.content?.text??""),checked:!!b.content?.checked,collection:b.content?.collection as CollectionData|undefined,marks:b.content?.marks as TextMarks|undefined,alignment:b.content?.alignment as Block["alignment"],imageUrl:b.content?.imageUrl??"",imageAlt:b.content?.imageAlt??""}));setBlocks(loadedBlocks);onTextChange?.(documentId,loadedBlocks.map((block:Block)=>block.text).join("\n"));setDirty(false);}
   else{const seed=initialText.split("\n").filter(Boolean).map(text=>({id:crypto.randomUUID(),type:"paragraph" as BlockType,text}));const initial=seed.length?seed:[makeBlock()];setBlocks(initial);onTextChange?.(documentId,initial.map(block=>block.text).join("\n"));setDirty(false);await supabase.from("document_blocks").insert(initial.map((b,i)=>({id:b.id,document_id:documentId,type:b.type,content:{text:b.text},position:i})));}
   setLoaded(true);
  };
  setLoaded(false);setDirty(false);setTagSuggestion(null);setSlashSuggestion(null);setFocusedBlockId(null);void load();return()=>{active=false;};
 },[documentId,workspaceId,onTextChange]);
 useEffect(()=>{
  if(!loaded||!dirty||!supabase||!workspaceId)return;
  const client=supabase;
  const version=saveVersion.current;
  let cancelled=false;
  setSaveStatus("saving");
  setSaveError("");
  const timeout=window.setTimeout(async()=>{
   try{
    const rows=blocks.map((b,i)=>({id:b.id,document_id:documentId,type:b.type,content:{text:b.text,checked:!!b.checked,...(b.collection?{collection:b.collection}:{}),...(b.marks?{marks:b.marks}:{}),...(b.alignment?{alignment:b.alignment}:{}),...(b.imageUrl!==undefined?{imageUrl:b.imageUrl}:{}),...(b.imageAlt!==undefined?{imageAlt:b.imageAlt}:{})},position:i,updated_at:new Date().toISOString()}));
    if(rows.length){
     const {error:saveError}=await client.from("document_blocks").upsert(rows);
     if(saveError)throw saveError;
    }
    const ids=rows.map(b=>b.id);
    const deletion=ids.length?client.from("document_blocks").delete().eq("document_id",documentId).not("id","in",`(${ids.join(",")})`):client.from("document_blocks").delete().eq("document_id",documentId);
    const {error:deleteError}=await deletion;
    if(deleteError)throw deleteError;
    if(!cancelled&&version===saveVersion.current){setDirty(false);setSaveStatus("saved");setSaveError("");}
   }catch(error){
    console.error("Block cloud save failed",error);
    if(!cancelled&&version===saveVersion.current){setSaveStatus("error");setSaveError("Cloud save failed. Your latest edits remain in this browser. Retry to sync.");}
   }
  },650);
  return()=>{cancelled=true;window.clearTimeout(timeout);};
 },[blocks,loaded,dirty,documentId,workspaceId,retryCount]);

 if(!loaded)return <div className="block-loading">Loading document blocks…</div>;
 return <div className="block-editor">
  <div className={"block-save-status "+saveStatus} role="status" aria-live="polite"><span>{saveStatus==="saving"?"Saving…":saveStatus==="saved"?"Saved to workspace":saveStatus==="error"?(saveError||"Save failed"):"Saved on this device"}</span>{saveStatus==="error"&&supabase&&workspaceId&&<button type="button" onClick={()=>{save(blocks);setRetryCount(value=>value+1);}}>Retry save</button>}</div>
  {blocks.map((block,index)=>{
   const options=slashSuggestion?.blockId===block.id?slashOptions(slashSuggestion.query):[];
   const style={fontWeight:block.marks?.bold?700:undefined,fontStyle:block.marks?.italic?"italic":undefined,textDecoration:block.marks?.underline?"underline":undefined,textAlign:block.alignment??"left"} as const;
   return <div className="editor-block" key={block.id}>
    <div className="block-tools"><GripVertical size={13}/><select aria-label="Block type" value={block.type} onChange={event=>update(block.id,{type:event.target.value as BlockType})}>{blockTypes.map(type=><option key={type} value={type}>{({paragraph:"Text",heading1:"Heading 1",heading2:"Heading 2",bullet:"Bulleted list",numbered:"Numbered list",checklist:"Checklist",quote:"Quote",code:"Code",image:"Image",collection:"Collection",divider:"Divider"} as Record<string,string>)[type]}</option>)}</select><button type="button" aria-label="Move block up" title="Move up" disabled={index===0} onClick={()=>move(block.id,-1)}><ArrowUp size={13}/></button><button type="button" aria-label="Move block down" title="Move down" disabled={index===blocks.length-1} onClick={()=>move(block.id,1)}><ArrowDown size={13}/></button><button type="button" aria-label="Delete block" title="Delete block" onClick={()=>remove(block.id)}><Trash2 size={13}/></button></div>
    {block.type==="collection"?<CollectionBlock value={block.collection??createCollectionData()} onChange={collection=>update(block.id,{collection})}/>:block.type==="divider"?<hr className="document-block-divider"/>:block.type==="image"?<div className="block-image-editor"><label>Image URL<input type="url" value={block.imageUrl??""} placeholder="https://…" onChange={event=>update(block.id,{imageUrl:event.target.value})}/></label><label>Alt text<input value={block.imageAlt??""} placeholder="Describe the image" onChange={event=>update(block.id,{imageAlt:event.target.value})}/></label>{isSafeImageUrl(block.imageUrl??"")&&<img src={block.imageUrl} alt={block.imageAlt||"Document image"}/>}</div>:<div className={"block-input-wrap block-"+block.type} data-number={block.type==="numbered"?numberedOrdinal(blocks,index):undefined}>
     {block.type==="checklist"&&<input type="checkbox" checked={!!block.checked} onChange={event=>update(block.id,{checked:event.target.checked})}/>}
     <textarea data-block-id={block.id} rows={block.type==="heading1"||block.type==="heading2"?1:2} value={block.text} style={style}
      onFocus={()=>setFocusedBlockId(block.id)}
      onChange={event=>{update(block.id,{text:event.target.value});const cursor=event.target.selectionStart;setTagSuggestion(detectTag(block.id,event.target.value,cursor));setSlashSuggestion(detectSlash(block.id,event.target.value,cursor));setSlashIndex(0);}}
      onClick={event=>{setFocusedBlockId(block.id);const text=event.currentTarget.value,cursor=event.currentTarget.selectionStart;setTagSuggestion(detectTag(block.id,text,cursor));setSlashSuggestion(detectSlash(block.id,text,cursor));}}
      onKeyUp={event=>{if(event.key!=="Enter"&&event.key!=="Tab"&&event.key!=="Escape"&&event.key!=="ArrowDown"&&event.key!=="ArrowUp"){const text=event.currentTarget.value,cursor=event.currentTarget.selectionStart;setTagSuggestion(detectTag(block.id,text,cursor));setSlashSuggestion(detectSlash(block.id,text,cursor));}}}
      onKeyDown={event=>{
       if(event.key==="Escape"){setTagSuggestion(null);setSlashSuggestion(null);return;}
       if(slashSuggestion?.blockId===block.id){const filtered=slashOptions(slashSuggestion.query);if(event.key==="ArrowDown"&&filtered.length){event.preventDefault();setSlashIndex(current=>(current+1)%filtered.length);return;}if(event.key==="ArrowUp"&&filtered.length){event.preventDefault();setSlashIndex(current=>(current-1+filtered.length)%filtered.length);return;}if((event.key==="Enter"||event.key==="Tab")&&filtered.length){event.preventDefault();applySlashCommand(block.id,filtered[Math.min(slashIndex,filtered.length-1)]);return;}}
       if((event.key==="Enter"||event.key==="Tab")&&tagSuggestion?.blockId===block.id){const choices=suggestOptions(tagSuggestion.query),chosen=choices[0]||tagSuggestion.query;if(chosen){event.preventDefault();insertTag(block.id,chosen);return;}}
       if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();splitBlock(block.id,event.currentTarget.value,event.currentTarget.selectionStart);}
      }}
      placeholder={index===0?"Start writing…":"Write a block…"}/>
     {slashSuggestion?.blockId===block.id&&<div className="slash-command-menu" role="listbox" aria-label="Block commands"><div className="slash-command-heading">INSERT BLOCK</div>{options.length?options.map((command,optionIndex)=><button type="button" role="option" aria-selected={optionIndex===slashIndex} className={optionIndex===slashIndex?"selected":""} key={command.key} onMouseDown={event=>event.preventDefault()} onClick={()=>applySlashCommand(block.id,command)}><span><b>{command.label}</b><small>{command.description}</small></span><kbd>/{command.key}</kbd></button>):<p className="slash-command-empty">No matching blocks</p>}</div>}
     {tagSuggestion?.blockId===block.id&&<div className="tag-suggestions">{suggestOptions(tagSuggestion.query).map(tag=><button type="button" key={tag} onMouseDown={event=>event.preventDefault()} onClick={()=>insertTag(block.id,tag)}>#{tag}</button>)}{tagSuggestion.query&&!knownTags.includes(tagSuggestion.query)&&<button type="button" className="tag-suggestion-create" onMouseDown={event=>event.preventDefault()} onClick={()=>insertTag(block.id,tagSuggestion.query)}>Create #{tagSuggestion.query}</button>}</div>}
    </div>}
   </div>;
  })}
  <div className="block-add-row"><button type="button" onClick={()=>add()}><Plus size={14}/> Add text</button><button type="button" onClick={()=>add("heading1")}>Heading</button><button type="button" onClick={()=>add("checklist")}>Checklist</button><button type="button" onClick={()=>add("bullet")}>Bullet</button><button type="button" onClick={()=>add("numbered")}>Numbered</button><button type="button" onClick={()=>add("quote")}>Quote</button><button type="button" onClick={()=>add("code")}>Code</button><button type="button" onClick={()=>add("divider")}>Divider</button><button type="button" onClick={()=>add("image")}>Image</button><button type="button" onClick={()=>add("collection")}>Collection</button></div>
 </div>;
}
