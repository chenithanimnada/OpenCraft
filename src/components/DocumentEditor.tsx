import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowDown,ArrowUp,Plus,Trash2,GripVertical,Sparkles,X,LoaderCircle,Check,RefreshCw} from "lucide-react";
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
type EditorProps={documentId:string;documentTitle?:string;workspaceId:string|null;initialText:string;knownTags?:string[];onTextChange?:(documentId:string,text:string)=>void;externalCommand?:ExternalCommand|null;onOpenAiSettings?:()=>void;};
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

export function DocumentEditor({documentId,documentTitle="",workspaceId,initialText,knownTags=[],onTextChange,externalCommand,onOpenAiSettings}:EditorProps){
 const [blocks,setBlocks]=useState<Block[]>(()=>[{id:"local-first",type:"paragraph",text:initialText}]);
 const [loaded,setLoaded]=useState(false),[dirty,setDirty]=useState(false);
 const [loadRetry,setLoadRetry]=useState(0),[loadError,setLoadError]=useState("");
 const [saveStatus,setSaveStatus]=useState<"local"|"saving"|"saved"|"error">("local");
 const [saveError,setSaveError]=useState("");
 const [retryCount,setRetryCount]=useState(0);
 const saveVersion=useRef(0);
 const [tagSuggestion,setTagSuggestion]=useState<TagSuggestion|null>(null),[slashSuggestion,setSlashSuggestion]=useState<SlashSuggestion|null>(null);
 const [slashIndex,setSlashIndex]=useState(0),[focusRequest,setFocusRequest]=useState<FocusRequest|null>(null),[focusedBlockId,setFocusedBlockId]=useState<string|null>(null);
 const lastCommandId=useRef<string|null>(null);
 const selectedRangeRef=useRef<{blockId:string;start:number;end:number}|null>(null);
 const [hasSelection,setHasSelection]=useState(false);
 const [aiWriterOpen,setAiWriterOpen]=useState(false);
 const [aiMode,setAiMode]=useState<"Write"|"Refine"|"Shorten"|"Elaborate"|"Summarize"|"Continue">("Write");
 const [aiInstruction,setAiInstruction]=useState("");
 const [aiResult,setAiResult]=useState("");
 const [aiBusy,setAiBusy]=useState(false);
 const [aiError,setAiError]=useState("");

 const detectTag=(blockId:string,text:string,cursor:number):TagSuggestion|null=>{const match=text.slice(0,cursor).match(/(^|[^\w#])#([A-Za-z0-9_/-]*)$/);if(!match)return null;return {blockId,start:cursor-match[2].length-1,end:cursor,query:match[2].toLowerCase()};};
 const detectSlash=(blockId:string,text:string,cursor:number):SlashSuggestion|null=>{if(cursor!==text.length)return null;const match=text.match(/^\/([a-z]*)$/i);if(!match)return null;return {blockId,query:match[1].toLowerCase()};};
 const suggestOptions=(query:string)=>{const matching=knownTags.filter(tag=>tag.startsWith(query));return query&&knownTags.includes(query)?[query,...matching.filter(tag=>tag!==query).slice(0,5)]:matching.slice(0,6);};
 const slashOptions=(query:string)=>slashCommands.filter(command=>(command.key+" "+command.label+" "+command.description).toLowerCase().includes(query));
 const save=(next:Block[])=>{setBlocks(next);setDirty(true);saveVersion.current+=1;try{localStorage.setItem("oc-blocks:"+documentId,JSON.stringify(next));setSaveError("");setLoadError("");setSaveStatus(supabase&&workspaceId?"saving":"local");}catch(error){console.warn("Local block backup failed",error);setSaveStatus("error");setSaveError("Could not create a local recovery copy. Check browser storage space and permissions.");}onTextChange?.(documentId,next.map(block=>block.text).join("\n"));};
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
 const openAiWriter=(mode:"Write"|"Refine"|"Shorten"|"Elaborate"|"Summarize"|"Continue")=>{setAiMode(mode);setAiInstruction(mode==="Write"?"Write a clear, useful passage about: ":mode==="Refine"?"Improve clarity and flow without changing the meaning.":mode==="Shorten"?"Make the selected or current text shorter while preserving key information.":mode==="Elaborate"?"Expand the selected or current text with useful detail.":mode==="Summarize"?"Summarize the selected or current text into the key points.":"Continue the text naturally from where it ends.");setAiResult("");setAiError("");setAiWriterOpen(true);};
 const runAiWriter=async()=>{
  const key=(()=>{try{return sessionStorage.getItem("oc-agent-api-key")||localStorage.getItem("oc-agent-api-key")||"";}catch{return "";}})();
  const model=(()=>{try{return localStorage.getItem("oc-agent-model")||"";}catch{return "";}})();
  const endpoint=(()=>{try{return (localStorage.getItem("oc-agent-base-url")||"https://integrate.api.nvidia.com/v1").trim().replace(/\/+$/,"");}catch{return "https://integrate.api.nvidia.com/v1";}})();
  if(!key||!model){setAiError("Configure your Brain API key and model in AI & Voice settings first.");return;}
  const selection=selectedRangeRef.current;
  const selectedBlock=selection?blocks.find(block=>block.id===selection.blockId):undefined;
  const targetText=selectedBlock&&selection?selectedBlock.text.slice(selection.start,selection.end):blocks.filter(block=>["paragraph","heading1","heading2","bullet","numbered","checklist","quote","code"].includes(block.type)).map(block=>block.text).filter(Boolean).join("\n");
  const documentContext=blocks.filter(block=>["paragraph","heading1","heading2","bullet","numbered","checklist","quote","code"].includes(block.type)).map(block=>block.text).filter(Boolean).join("\n").slice(0,10000);
  const instruction=aiInstruction.trim();
  if(aiMode==="Write"&&!instruction){setAiError("Describe what you want the AI to write.");return;}
  setAiBusy(true);setAiError("");setAiResult("");
  const task=aiMode==="Write"?"Write new document content":aiMode==="Refine"?"Refine the text":aiMode==="Shorten"?"Shorten the text":aiMode==="Elaborate"?"Elaborate on the text":aiMode==="Summarize"?"Summarize the text":"Continue the text";
  const userPrompt="Task: "+task+".\nInstructions: "+(instruction||"Use your best judgement.")+"\n\nTarget text:\n"+(targetText||"(No text selected.)")+"\n\nDocument title: "+(documentTitle||"Untitled")+"\nDocument context:\n"+documentContext+"\n\nReturn only the resulting text. Do not add commentary, markdown fences, or an explanation.";
  try{
   const response=await fetch("/api/agent/chat",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify({endpoint,request:{model,messages:[{role:"system",content:"You are OpenCraft Writer, an expert editor. Follow the user's operation exactly, preserve factual meaning, do not invent facts, and return only the revised or newly written text."},{role:"user",content:userPrompt}],temperature:0.35,max_tokens:2200,stream:false}})});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload?.error?.message||(typeof payload?.error==="string"?payload.error:"")||payload?.message||("AI Writer returned HTTP "+response.status));
   const raw=payload?.choices?.[0]?.message?.content;
   const output=typeof raw==="string"?raw:Array.isArray(raw)?raw.map((part:any)=>part.text||"").join(""):String(raw??"");
   if(!output.trim())throw new Error("The Brain returned an empty response.");
   setAiResult(output.trim());
  }catch(error){setAiError(error instanceof Error?error.message:"AI Writer could not complete this request.");}
  finally{setAiBusy(false);}
 };
 const applyAiResult=(replaceTarget:boolean)=>{
  const output=aiResult.trim();if(!output)return;
  const paragraphs=output.split(/\n{2,}/).map(text=>text.trim()).filter(Boolean).map(text=>({id:crypto.randomUUID(),type:"paragraph" as BlockType,text}));
  if(!paragraphs.length)return;
  const selection=selectedRangeRef.current;
  const target=selection?blocks.find(block=>block.id===selection.blockId):undefined;
  if(replaceTarget&&selection&&target){
   const nextText=target.text.slice(0,selection.start)+output+target.text.slice(selection.end);
   save(blocks.map(block=>block.id===target.id?{...block,text:nextText}:block));
  }else if(replaceTarget){
   const textTypes=["paragraph","heading1","heading2","bullet","numbered","checklist","quote","code"];
   const next:Block[]=[];let inserted=false;
   for(const block of blocks){
    if(textTypes.includes(block.type)){if(!inserted){next.push(...paragraphs);inserted=true;}continue;}
    next.push(block);
   }
   if(!inserted)next.push(...paragraphs);
   save(next);
  }else save([...blocks,...paragraphs]);
  setAiWriterOpen(false);setAiResult("");setAiInstruction("");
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
  const readBackup=():Block[]|null=>{
   try{const saved=localStorage.getItem("oc-blocks:"+documentId);if(!saved)return null;const parsed=JSON.parse(saved);if(!Array.isArray(parsed))return null;return parsed.filter((block:any)=>block&&typeof block.id==="string"&&typeof block.type==="string"&&typeof block.text==="string") as Block[];}catch(error){console.warn("Local block restore failed",error);return null;}
  };
  const textFallback=():Block[]=>{
   const paragraphs=initialText.split("\n").filter(Boolean).map(text=>({id:crypto.randomUUID(),type:"paragraph" as BlockType,text}));
   return paragraphs.length?paragraphs:[{id:"local-first-"+documentId,type:"paragraph" as BlockType,text:""}];
  };
  const load=async()=>{
   const backup=readBackup();
   if(!supabase||!workspaceId){
    const restored=backup?.length?backup:textFallback();
    setBlocks(restored);onTextChange?.(documentId,restored.map(block=>block.text).join("\n"));setDirty(false);setSaveStatus("local");setSaveError("");setLoadError("");setLoaded(true);return;
   }
   const {data,error}=await supabase.from("document_blocks").select("id,type,content,position").eq("document_id",documentId).order("position");
   if(!active)return;
   if(error){
    console.error("Block load failed",error);
    const recovered=backup?.length?backup:textFallback();
    setBlocks(recovered);onTextChange?.(documentId,recovered.map(block=>block.text).join("\n"));setDirty(false);
    setLoadError("The cloud copy could not be loaded. "+(backup?.length?"Your local recovery copy is open; retry the cloud read before making changes.":"A text-only fallback is open; retry loading before editing."));
    setSaveStatus("error");setSaveError(error.message||"Cloud document load failed.");setLoaded(true);return;
   }
   if(data?.length){
    const loadedBlocks=data.map((b:any)=>({id:b.id,type:b.type as BlockType,text:String(b.content?.text??""),checked:!!b.content?.checked,collection:b.content?.collection as CollectionData|undefined,marks:b.content?.marks as TextMarks|undefined,alignment:b.content?.alignment as Block["alignment"],imageUrl:b.content?.imageUrl??"",imageAlt:b.content?.imageAlt??""}));
    setBlocks(loadedBlocks);onTextChange?.(documentId,loadedBlocks.map((block:Block)=>block.text).join("\n"));setDirty(false);setSaveStatus("saved");setSaveError("");setLoadError("");
   }else{
    const restored=backup?.length?backup:textFallback();
    setBlocks(restored);onTextChange?.(documentId,restored.map(block=>block.text).join("\n"));setDirty(false);setLoadError("");
    const rows=restored.map((b,i)=>({id:b.id,document_id:documentId,type:b.type,content:{text:b.text,checked:!!b.checked,...(b.collection?{collection:b.collection}:{}),...(b.marks?{marks:b.marks}:{}),...(b.alignment?{alignment:b.alignment}:{}),...(b.imageUrl!==undefined?{imageUrl:b.imageUrl}:{}),...(b.imageAlt!==undefined?{imageAlt:b.imageAlt}:{})},position:i}));
    const {error:seedError}=await supabase.from("document_blocks").upsert(rows);
    if(!active)return;
    if(seedError){console.error("Document recovery seed failed",seedError);setSaveStatus("error");setSaveError("The recovered document is open, but the cloud copy could not be restored. Use Retry save.");}
    else{setSaveStatus("saved");setSaveError("");}
   }
   setLoaded(true);
  };
  selectedRangeRef.current=null;setHasSelection(false);setAiWriterOpen(false);setAiResult("");setLoadError("");setSaveError("");setBlocks([]);
  setLoaded(false);setDirty(false);setTagSuggestion(null);setSlashSuggestion(null);setFocusedBlockId(null);void load();return()=>{active=false;};
 },[documentId,workspaceId,onTextChange,loadRetry]);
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
  <div className={"block-save-status "+saveStatus} role="status" aria-live="polite"><span>{loadError||(saveStatus==="saving"?"Saving…":saveStatus==="saved"?"Saved to workspace":saveStatus==="error"?(saveError||"Save failed"):"Saved on this device")}</span>{loadError?<button type="button" onClick={()=>setLoadRetry(value=>value+1)}>Retry loading</button>:saveStatus==="error"&&<button type="button" onClick={()=>{save(blocks);setRetryCount(value=>value+1);}}>Retry save</button>}}</div>
  <div className="block-ai-toolbar"><span><Sparkles size={14}/> AI tools</span>{(["Write","Refine","Shorten","Elaborate","Summarize","Continue"] as const).map(mode=><button type="button" key={mode} onClick={()=>openAiWriter(mode)}>{mode}</button>)}</div>
  {blocks.map((block,index)=>{
   const options=slashSuggestion?.blockId===block.id?slashOptions(slashSuggestion.query):[];
   const style={fontWeight:block.marks?.bold?700:undefined,fontStyle:block.marks?.italic?"italic":undefined,textDecoration:block.marks?.underline?"underline":undefined,textAlign:block.alignment??"left"} as const;
   return <div className="editor-block" key={block.id}>
    <div className="block-tools"><GripVertical size={13}/><select aria-label="Block type" value={block.type} onChange={event=>update(block.id,{type:event.target.value as BlockType})}>{blockTypes.map(type=><option key={type} value={type}>{({paragraph:"Text",heading1:"Heading 1",heading2:"Heading 2",bullet:"Bulleted list",numbered:"Numbered list",checklist:"Checklist",quote:"Quote",code:"Code",image:"Image",collection:"Collection",divider:"Divider"} as Record<string,string>)[type]}</option>)}</select><button type="button" aria-label="Move block up" title="Move up" disabled={index===0} onClick={()=>move(block.id,-1)}><ArrowUp size={13}/></button><button type="button" aria-label="Move block down" title="Move down" disabled={index===blocks.length-1} onClick={()=>move(block.id,1)}><ArrowDown size={13}/></button><button type="button" aria-label="Delete block" title="Delete block" onClick={()=>remove(block.id)}><Trash2 size={13}/></button></div>
    {block.type==="collection"?<CollectionBlock value={block.collection??createCollectionData()} onChange={collection=>update(block.id,{collection})}/>:block.type==="divider"?<hr className="document-block-divider"/>:block.type==="image"?<div className="block-image-editor"><label>Image URL<input type="url" value={block.imageUrl??""} placeholder="https://…" onChange={event=>update(block.id,{imageUrl:event.target.value})}/></label><label>Alt text<input value={block.imageAlt??""} placeholder="Describe the image" onChange={event=>update(block.id,{imageAlt:event.target.value})}/></label>{isSafeImageUrl(block.imageUrl??"")&&<img src={block.imageUrl} alt={block.imageAlt||"Document image"}/>}</div>:<div className={"block-input-wrap block-"+block.type} data-number={block.type==="numbered"?numberedOrdinal(blocks,index):undefined}>
     {block.type==="checklist"&&<input type="checkbox" checked={!!block.checked} onChange={event=>update(block.id,{checked:event.target.checked})}/>}
     <textarea data-block-id={block.id} rows={block.type==="heading1"||block.type==="heading2"?1:2} value={block.text} style={style}
      onFocus={()=>setFocusedBlockId(block.id)}
      onSelect={event=>{const start=event.currentTarget.selectionStart,end=event.currentTarget.selectionEnd;if(end>start){selectedRangeRef.current={blockId:block.id,start,end};setHasSelection(true);}else if(selectedRangeRef.current?.blockId===block.id){selectedRangeRef.current=null;setHasSelection(false);}}}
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
  {aiWriterOpen&&<div className="block-ai-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!aiBusy)setAiWriterOpen(false);}}><section className="block-ai-dialog" role="dialog" aria-modal="true" aria-label="AI Writer"><header><span><Sparkles size={17}/> AI Writer</span><button type="button" onClick={()=>setAiWriterOpen(false)} disabled={aiBusy} aria-label="Close"><X size={17}/></button></header><div className="block-ai-modes">{(["Write","Refine","Shorten","Elaborate","Summarize","Continue"] as const).map(mode=><button type="button" key={mode} className={aiMode===mode?"selected":""} onClick={()=>{setAiMode(mode);setAiResult("");setAiError("");}}>{mode}</button>)}</div><label className="block-ai-instruction">What should the AI do?<textarea rows={3} value={aiInstruction} onChange={event=>setAiInstruction(event.target.value)} placeholder="Describe what you want to write or how to improve the text…"/></label><p className="block-ai-context">{hasSelection?"Selected text will be the primary target.":"No text selected. The AI will use the document text as context; the original stays untouched until you apply a result."}</p>{aiError&&<p className="block-ai-error" role="alert">{aiError}{aiError.includes("AI & Voice")&&onOpenAiSettings&&<button type="button" onClick={onOpenAiSettings}>Open AI settings</button>}</p>}{aiResult&&<><label className="block-ai-result-label">Review the suggestion<textarea rows={9} value={aiResult} onChange={event=>setAiResult(event.target.value)}/></label><p className="block-ai-review">Nothing changes in your document until you choose an apply action.</p></>}<footer><button type="button" className="secondary" onClick={()=>void runAiWriter()} disabled={aiBusy}>{aiBusy?<LoaderCircle className="ai-spin" size={14}/>:<RefreshCw size={14}/>} {aiBusy?"Generating…":"Generate"}</button>{aiResult&&<><button type="button" className="secondary" onClick={()=>applyAiResult(false)}>Insert at end</button><button type="button" onClick={()=>applyAiResult(true)}><Check size={14}/>{hasSelection?"Replace selection":"Replace document text"}</button></>}</footer></section></div>}
  <div className="block-add-row"><button type="button" onClick={()=>add()}><Plus size={14}/> Add text</button><button type="button" onClick={()=>add("heading1")}>Heading</button><button type="button" onClick={()=>add("checklist")}>Checklist</button><button type="button" onClick={()=>add("bullet")}>Bullet</button><button type="button" onClick={()=>add("numbered")}>Numbered</button><button type="button" onClick={()=>add("quote")}>Quote</button><button type="button" onClick={()=>add("code")}>Code</button><button type="button" onClick={()=>add("divider")}>Divider</button><button type="button" onClick={()=>add("image")}>Image</button><button type="button" onClick={()=>add("collection")}>Collection</button></div>
 </div>;
}
