import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import {BrandMark} from "@/components/BrandMark";
import type {DocumentStyle} from "@/components/DocumentStylePanel";

type SnapshotBlock={id?:string;type:string;content?:any;position?:number};
type SnapshotCollection={title?:string;fields?:{id:string;name:string;type:string}[];rows?:{id:string;values:Record<string,unknown>}[];views?:{id:string;name:string;type:string}[];activeViewId?:string};
type PublishedRecord={title:string;content:{blocks?:SnapshotBlock[];style?:DocumentStyle};published_at:string};
function CollectionSnapshot({value}:{value:SnapshotCollection}){
 const fields=value.fields??[],rows=value.rows??[];
 return <section className="public-collection"><h3>{value.title||"Collection"}</h3>{rows.length===0?<p>No items.</p>:<div className="public-collection-scroll"><table><thead><tr>{fields.map(field=><th key={field.id}>{field.name}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id}>{fields.map(field=><td key={field.id}>{String(row.values[field.id]??"")}</td>)}</tr>)}</tbody></table></div>}</section>;
}
function numberedOrdinal(blocks:SnapshotBlock[],index:number){let count=1;for(let i=index-1;i>=0&&blocks[i].type==="numbered";i--)count++;return count;}
function PageBlock({block,ordinal}:{block:SnapshotBlock;ordinal:number}){
 const content=block.content??{},text=String(content.text??"");
 if(block.type==="divider")return <hr className="public-divider"/>;
 if(block.type==="image"){const url=String(content.imageUrl??"");try{const parsed=new URL(url);if(parsed.protocol==="https:"||parsed.protocol==="http:")return <figure className="public-image"><img src={url} alt={String(content.imageAlt||"Document image")}/>{content.imageAlt&&<figcaption>{String(content.imageAlt)}</figcaption>}</figure>;}catch{return null;}return null;}
 if(block.type==="numbered")return <p className="public-numbered"><span>{ordinal}.</span>{text}</p>;
 if(block.type==="heading1")return <h1 className="public-h1">{text}</h1>;
 if(block.type==="heading2")return <h2 className="public-h2">{text}</h2>;
 if(block.type==="quote")return <blockquote className="public-quote">{text}</blockquote>;
 if(block.type==="code")return <pre className="public-code"><code>{text}</code></pre>;
 if(block.type==="bullet")return <p className="public-bullet"><span>•</span>{text}</p>;
 if(block.type==="checklist")return <p className="public-checklist"><span>{content.checked?"☑":"☐"}</span>{text}</p>;
 if(block.type==="collection"&&content.collection)return <CollectionSnapshot value={content.collection as SnapshotCollection}/>;
 return <p className="public-paragraph">{text||" "}</p>;
}
export function PublishedPageView({slug}:{slug:string}){
 const [record,setRecord]=useState<PublishedRecord|null>(null);
 const [loading,setLoading]=useState(true);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  let active=true;
  const load=async()=>{
   if(!supabase){setLoading(false);setFailed(true);return;}
   const {data,error}=await supabase.from("published_pages").select("title,content,published_at").eq("slug",slug).eq("is_published",true).maybeSingle();
   if(!active)return;
   if(error){console.error("Published page load failed",error);setFailed(true);}
   else if(data){setRecord({title:data.title,content:data.content as PublishedRecord["content"],published_at:data.published_at});setFailed(false);}
   else setFailed(true);
   setLoading(false);
  };
  void load();
  return()=>{active=false;};
 },[slug]);
 if(loading)return <main className="public-page-shell"><div className="public-loading">Opening page…</div></main>;
 if(failed||!record)return <main className="public-page-shell"><div className="public-not-found"><BrandMark/><h1>This page isn’t available</h1><p>It may have been unpublished or the link may be incorrect.</p><a href="/">Open OpenCraft</a></div></main>;
 const style={fontFamily:"sans",fontSize:"medium",pageWidth:"standard",background:"",textColor:"",...(record.content.style??{})} as DocumentStyle;
 const family=style.fontFamily==="serif"?"Georgia, 'Times New Roman', serif":style.fontFamily==="mono"?"ui-monospace, SFMono-Regular, Menlo, monospace":style.fontFamily==="rounded"?"ui-rounded, 'SF Pro Rounded', system-ui, sans-serif":"Inter, ui-sans-serif, system-ui, sans-serif";
 const maxWidth=style.pageWidth==="narrow"?650:style.pageWidth==="wide"?1000:790;
 return <main className="public-page-shell"><article className="public-document" style={{fontFamily:family,fontSize:style.fontSize==="small"?13:style.fontSize==="large"?16:14,color:style.textColor||"#292929",background:style.background||"#fff",maxWidth}}><header className="public-document-header"><h1>{record.title}</h1></header><div className="public-document-body">{(record.content.blocks??[]).map((block,index)=><PageBlock key={block.id||index} block={block} ordinal={block.type==="numbered"?numberedOrdinal(record.content.blocks??[],index):1}/>)}</div></article><footer className="public-footer"><a href="/">Made with OpenCraft</a></footer></main>;
}
