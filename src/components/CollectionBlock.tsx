import {useMemo,useState,type DragEvent,type FormEvent} from "react";
import {Columns3,Grid2X2,Plus,Search,Table2,Trash2,X} from "lucide-react";

export type CollectionFieldType="text"|"number"|"date"|"checkbox"|"select";
export type CollectionField={id:string;name:string;type:CollectionFieldType;options?:string[]};
export type CollectionRow={id:string;values:Record<string,string|number|boolean>};
export type CollectionView={id:string;name:string;type:"table"|"gallery"|"kanban"};
export type CollectionData={
 title:string;
 fields:CollectionField[];
 rows:CollectionRow[];
 views:CollectionView[];
 activeViewId:string;
 groupFieldId:string;
};

export function createCollectionData(viewType:CollectionView["type"]="table"):CollectionData{
 const viewId=crypto.randomUUID();
 return {
  title:"Collection",
  fields:[
   {id:"title",name:"Name",type:"text"},
   {id:"status",name:"Status",type:"select",options:["To do","In progress","Done"]}
  ],
  rows:[],
  views:[{id:viewId,name:viewType==="table"?"Table":viewType==="gallery"?"Gallery":"Kanban",type:viewType}],
  activeViewId:viewId,
  groupFieldId:"status"
 };
}

type Props={value:CollectionData;onChange:(next:CollectionData)=>void};

export function CollectionBlock({value,onChange}:Props){
 const [search,setSearch]=useState("");
 const [addingField,setAddingField]=useState(false);
 const [fieldName,setFieldName]=useState("");
 const [fieldType,setFieldType]=useState<CollectionFieldType>("text");
 const [editingTitle,setEditingTitle]=useState(false);
 const views=value.views?.length?value.views:[{id:"table",name:"Table",type:"table" as const}];
 const activeView=views.find(view=>view.id===value.activeViewId)||views[0];
 const titleField=value.fields[0];
 const groupField=value.fields.find(field=>field.id===value.groupFieldId&&field.type==="select")||value.fields.find(field=>field.type==="select");
 const visibleRows=useMemo(()=>value.rows.filter(row=>!search.trim()||value.fields.some(field=>String(row.values[field.id]??"").toLowerCase().includes(search.trim().toLowerCase()))),[value.rows,value.fields,search]);

 const change=(patch:Partial<CollectionData>)=>onChange({...value,...patch});
 const updateField=(id:string,patch:Partial<CollectionField>)=>change({fields:value.fields.map(field=>field.id===id?{...field,...patch}:field)});
 const updateRow=(id:string,fieldId:string,next:string|number|boolean)=>{
  change({rows:value.rows.map(row=>row.id===id?{...row,values:{...row.values,[fieldId]:next}}:row)});
 };
 const addRow=()=>{
  const values:Record<string,string|number|boolean>={};
  value.fields.forEach(field=>{values[field.id]=field.type==="checkbox"?false:field.id==="status"?(field.options?.[0]||"To do"):"";});
  change({rows:[...value.rows,{id:crypto.randomUUID(),values}]});
 };
 const addView=(type:CollectionView["type"])=>{
  const existing=value.views.find(view=>view.type===type);
  if(existing){change({activeViewId:existing.id});return;}
  if(type==="kanban"&&!groupField){
   const status:CollectionField={id:crypto.randomUUID(),name:"Status",type:"select",options:["To do","In progress","Done"]};
   const nextRows=value.rows.map(row=>({...row,values:{...row.values,[status.id]:"To do"}}));
   const view={id:crypto.randomUUID(),name:"Kanban",type};
   change({fields:[...value.fields,status],rows:nextRows,views:[...value.views,view],activeViewId:view.id,groupFieldId:status.id});
   return;
  }
  const view={id:crypto.randomUUID(),name:type==="table"?"Table":type==="gallery"?"Gallery":"Kanban",type};
  change({views:[...value.views,view],activeViewId:view.id});
 };
 const addField=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  const name=fieldName.trim();
  if(!name||value.fields.length>=21)return;
  const field:CollectionField={id:crypto.randomUUID(),name,type:fieldType,...(fieldType==="select"?{options:["To do","In progress","Done"]}:{})};
  change({fields:[...value.fields,field]});
  setFieldName("");
  setFieldType("text");
  setAddingField(false);
 };
 const removeField=(id:string)=>{
  if(id===value.fields[0]?.id)return;
  const fields=value.fields.filter(field=>field.id!==id);
  const rows=value.rows.map(row=>{const values={...row.values};delete values[id];return {...row,values};});
  change({fields,rows,groupFieldId:value.groupFieldId===id?(fields.find(field=>field.type==="select")?.id||""):value.groupFieldId});
 };
 const changeStatus=(rowId:string,status:string,field:CollectionField)=>{
  updateRow(rowId,field.id,status);
 };
 const onDrop=(event:DragEvent<HTMLDivElement>,status:string)=>{
  event.preventDefault();
  const rowId=event.dataTransfer.getData("text/plain");
  if(rowId&&groupField)updateRow(rowId,groupField.id,status);
 };
 const deleteRow=(id:string)=>change({rows:value.rows.filter(row=>row.id!==id)});
 const updateView=(id:string,patch:Partial<CollectionView>)=>change({views:value.views.map(view=>view.id===id?{...view,...patch}:view)});

 const renderCell=(row:CollectionRow,field:CollectionField)=>{
  const current=row.values[field.id];
  if(field.type==="checkbox")return <input aria-label={field.name} className="collection-cell-checkbox" type="checkbox" checked={!!current} onChange={event=>updateRow(row.id,field.id,event.target.checked)}/>;
  if(field.type==="select")return <select aria-label={field.name} className="collection-cell-select" value={String(current??"")} onChange={event=>updateRow(row.id,field.id,event.target.value)}><option value="">—</option>{(field.options?.length?field.options:["To do","In progress","Done"]).map(option=><option key={option} value={option}>{option}</option>)}</select>;
  return <input aria-label={field.name} className="collection-cell-input" type={field.type==="number"?"number":field.type==="date"?"date":"text"} value={String(current??"")} onChange={event=>updateRow(row.id,field.id,field.type==="number"?(event.target.value===""?"":Number(event.target.value)):event.target.value)} placeholder={field.id===value.fields[0]?.id?"Untitled":""}/>;
 };

 return <section className="collection-block">
  <header className="collection-block-heading">
   {editingTitle?<input autoFocus aria-label="Collection name" value={value.title} onChange={event=>change({title:event.target.value})} onBlur={()=>setEditingTitle(false)} onKeyDown={event=>{if(event.key==="Enter"||event.key==="Escape")setEditingTitle(false);}}/>:<button type="button" className="collection-title" onClick={()=>setEditingTitle(true)}>{value.title||"Collection"}</button>}
   <div className="collection-heading-actions">
    <label className="collection-search"><Search size={14}/><input aria-label="Search collection" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search"/></label>
    <button type="button" className="collection-add-row" onClick={addRow}><Plus size={14}/> New Entry</button>
   </div>
  </header>
  <div className="collection-views" role="tablist" aria-label="Collection views">
   {views.map(view=><div className="collection-view-tab-wrap" key={view.id}><button type="button" role="tab" aria-selected={activeView.id===view.id} className={"collection-view-tab"+(activeView.id===view.id?" is-active":"")} onClick={()=>change({activeViewId:view.id})}>{view.type==="table"?<Table2 size={14}/>:view.type==="gallery"?<Grid2X2 size={14}/>:<Columns3 size={14}/>}<span>{view.name}</span></button><input className="collection-view-rename" aria-label={"Rename "+view.name+" view"} value={view.name} onChange={event=>updateView(view.id,{name:event.target.value})}/></div>)}
   <div className="collection-add-view">
    <button type="button" onClick={()=>addView("table")} title="Add table view"><Plus size={13}/> Table</button>
    <button type="button" onClick={()=>addView("gallery")} title="Add gallery view"><Plus size={13}/> Gallery</button>
    <button type="button" onClick={()=>addView("kanban")} title="Add Kanban view"><Plus size={13}/> Kanban</button>
   </div>
  </div>

  <div className="collection-property-toolbar">
   <button type="button" onClick={()=>setAddingField(value.fields.length<21)} disabled={value.fields.length>=21}><Plus size={13}/> Property</button>
   <span>{value.fields.length} of 21 properties</span>
   {groupField&&activeView.type==="kanban"&&<label>Group by <select value={groupField.id} onChange={event=>change({groupFieldId:event.target.value})}>{value.fields.filter(field=>field.type==="select").map(field=><option key={field.id} value={field.id}>{field.name}</option>)}</select></label>}
  </div>
  {addingField&&<form className="collection-add-field" onSubmit={addField}>
   <input autoFocus value={fieldName} onChange={event=>setFieldName(event.target.value)} placeholder="Property name" aria-label="Property name"/>
   <select value={fieldType} onChange={event=>setFieldType(event.target.value as CollectionFieldType)} aria-label="Property type"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="checkbox">Checkbox</option><option value="select">Single select</option></select>
   <button type="submit" disabled={!fieldName.trim()||value.fields.length>=21}>Add</button>
   <button type="button" aria-label="Cancel property" onClick={()=>setAddingField(false)}><X size={14}/></button>
  </form>}

  {activeView.type==="table"?<div className="collection-table-wrap"><table className="collection-table">
   <thead><tr>{value.fields.map(field=><th key={field.id}><div className="collection-field-heading"><input aria-label={"Rename "+field.name} value={field.name} onChange={event=>updateField(field.id,{name:event.target.value})}/>{field.id!==titleField?.id&&<button type="button" title={"Remove "+field.name} aria-label={"Remove "+field.name} onClick={()=>removeField(field.id)}><Trash2 size={12}/></button>}</div><select aria-label={"Type for "+field.name} value={field.type} disabled={field.id===titleField?.id} onChange={event=>updateField(field.id,{type:event.target.value as CollectionFieldType,options:event.target.value==="select"?(field.options?.length?field.options:["To do","In progress","Done"]):undefined})}><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="checkbox">Checkbox</option><option value="select">Single select</option></select></th>)}<th className="collection-row-actions-head"></th></tr></thead>
   <tbody>{visibleRows.map(row=><tr key={row.id}>{value.fields.map(field=><td key={field.id}>{renderCell(row,field)}</td>)}<td><button type="button" className="collection-delete-row" aria-label="Delete entry" onClick={()=>deleteRow(row.id)}><Trash2 size={13}/></button></td></tr>)}</tbody>
  </table>{visibleRows.length===0&&<div className="collection-empty">{search?"No matching entries.":"This collection is empty."} <button type="button" onClick={addRow}>Add an entry</button></div>}</div>
  :activeView.type==="gallery"?<div className="collection-gallery">{visibleRows.map(row=><article className="collection-gallery-card" key={row.id}><div className="collection-gallery-cover"><Grid2X2 size={18}/></div><div className="collection-gallery-card-title">{String(row.values[titleField?.id||"title"]||"Untitled")}</div><div className="collection-gallery-properties">{value.fields.slice(1).map(field=><div key={field.id}><span>{field.name}</span><strong>{field.type==="checkbox"?(row.values[field.id]?"Yes":"No"):String(row.values[field.id]??"—")}</strong></div>)}</div><button type="button" className="collection-delete-row" aria-label="Delete entry" onClick={()=>deleteRow(row.id)}><Trash2 size={13}/></button></article>)}{visibleRows.length===0&&<div className="collection-empty">{search?"No matching entries.":"This collection is empty."} <button type="button" onClick={addRow}>Add an entry</button></div>}</div>
  :<div className="collection-kanban">{(groupField?.options?.length?groupField.options:["To do","In progress","Done"]).map(status=><section className="collection-kanban-column" key={status} onDragOver={event=>event.preventDefault()} onDrop={event=>onDrop(event,status)}><header><b>{status}</b><span>{visibleRows.filter(row=>String(row.values[groupField?.id||""]??"")===status).length}</span></header>{visibleRows.filter(row=>String(row.values[groupField?.id||""]??"")===status).map(row=><article className="collection-kanban-card" key={row.id} draggable onDragStart={event=>event.dataTransfer.setData("text/plain",row.id)}><strong>{String(row.values[titleField?.id||"title"]||"Untitled")}</strong>{value.fields.slice(1).filter(field=>field.id!==groupField?.id).map(field=><small key={field.id}>{field.name}: {String(row.values[field.id]??"—")}</small>)}<select aria-label={"Move "+String(row.values[titleField?.id||"title"]||"entry")} value={String(row.values[groupField?.id||""]??"")} onChange={event=>groupField&&changeStatus(row.id,event.target.value,groupField)}>{(groupField?.options?.length?groupField.options:["To do","In progress","Done"]).map(option=><option key={option}>{option}</option>)}</select></article>)}</section>)}</div>}
 </section>;
}
