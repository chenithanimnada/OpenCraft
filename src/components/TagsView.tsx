import {useState} from "react";
import {MoreHorizontal, Pin, PinOff, Tag as TagIcon} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

export type TaggedDocument = {
  id:string;
  title:string;
  folder:string;
  emoji:string;
  excerpt:string;
  tags:string[];
  kind?:"document"|"task";
};

type Props = {
  tags:string[];
  documents:TaggedDocument[];
  pinnedTags:string[];
  selectedTag:string|null;
  onSelectTag:(tag:string|null)=>void;
  onOpenDocument:(id:string)=>void;
  onOpenTask:(id:string)=>void;
  onTogglePinnedTag:(tag:string)=>void;
  onRenameTag:(source:string,replacement:string)=>void;
  onDeleteTag:(tag:string)=>void;
};

export function TagsView({
  tags,documents,pinnedTags,selectedTag,onSelectTag,onOpenDocument,onOpenTask,onTogglePinnedTag,onRenameTag,onDeleteTag
}:Props) {
  const [renameTarget,setRenameTarget]=useState<string|null>(null);
  const [renameValue,setRenameValue]=useState("");
  const [deleteTarget,setDeleteTarget]=useState<string|null>(null);
  const [renameError,setRenameError]=useState("");

  const selectedMatches=(tag:string)=>!selectedTag|| (selectedTag.includes("/")?tag===selectedTag:tag===selectedTag||tag.startsWith(selectedTag+"/"));
  const visibleTags=tags.filter(selectedMatches);
  const visibleDocuments=documents.filter(doc=>!selectedTag||doc.tags.some(selectedMatches));
  const pinned=(tag:string)=>pinnedTags.includes(tag);

  const openRename=(tag:string)=>{setRenameTarget(tag);setRenameValue(tag);setRenameError("");};
  const submitRename=()=>{
    const next=renameValue.trim().replace(/^#/,"").toLowerCase();
    if(!next||next.includes(" ")||next.startsWith("/")||next.endsWith("/")||next.split("/").some(part=>!part)){
      setRenameError("Enter a valid tag name.");
      return;
    }
    if(next===renameTarget){setRenameTarget(null);return;}
    onRenameTag(renameTarget!,next);
    setRenameTarget(null);
  };

  return <section className="tags-view">
    <header className="tags-view-header">
      <div className="tags-view-heading">
        <h1>{selectedTag?"#"+selectedTag:"All Tags"}</h1>
      </div>
    </header>

    <div className="tags-filter-row" aria-label="Tags">
      <button type="button" className={"tags-filter-chip"+(!selectedTag?" selected":"")} onClick={()=>onSelectTag(null)}>All Tags</button>
      {visibleTags.map(tag=><div className="tags-filter-wrap" key={tag}>
        <button type="button" className={"tags-filter-chip"+(selectedTag===tag?" selected":"")} onClick={()=>onSelectTag(tag)}>#{tag}</button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="tags-filter-more" aria-label={"More actions for #"+tag}><MoreHorizontal size={14}/></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={()=>onTogglePinnedTag(tag)}>{pinned(tag)?<><PinOff size={14}/> Remove from Sidebar</>:<><Pin size={14}/> Pin to Sidebar</>}</DropdownMenuItem>
            <DropdownMenuSeparator/>
            <DropdownMenuItem onSelect={()=>openRename(tag)}>Rename</DropdownMenuItem>
            <DropdownMenuItem className="text-red-600 focus:text-red-600" onSelect={()=>setDeleteTarget(tag)}>Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>)}
    </div>

    {visibleDocuments.length===0?<div className="tags-empty">
      <TagIcon size={23}/>
      <span>{selectedTag?"No documents with this tag yet.":"No tags yet"}</span>
      {!selectedTag&&<small>Add tags with # in a document.</small>}
    </div>:<div className="tags-document-grid">
      {visibleDocuments.map(doc=><article className="tags-document-card" key={doc.id}>
        <button type="button" className="tags-document-open" onClick={()=>doc.kind==="task"?onOpenTask(doc.id):onOpenDocument(doc.id)}>
          <div className="tags-document-preview">
            <div className="tags-document-preview-top"><span>{doc.emoji}</span><small>{doc.folder||"Unsorted"}</small></div>
            <b>{doc.title}</b>
            <p>{doc.excerpt}</p>
            <span className="tags-document-preview-lines" aria-hidden="true"><i/><i/><i/></span>
          </div>
          <span className="tags-document-title">{doc.title}</span>
        </button>
        <div className="tags-document-card-footer">
          <div className="tags-document-labels">
            {doc.tags.map(tag=><button type="button" key={tag} onClick={()=>onSelectTag(tag)} className="tags-document-label">#{tag}</button>)}
          </div>
          <button type="button" className="tags-document-open-small" onClick={()=>doc.kind==="task"?onOpenTask(doc.id):onOpenDocument(doc.id)} aria-label={(doc.kind==="task"?"Open task ":"Open ")+doc.title}>↗</button>
        </div>
      </article>)}
    </div>}

    {renameTarget!==null&&<div className="tags-modal-backdrop" onMouseDown={event=>event.target===event.currentTarget&&setRenameTarget(null)}>
      <form className="tags-modal" onSubmit={event=>{event.preventDefault();submitRename();}}>
        <h2>Rename Tag</h2>
        <label htmlFor="tags-rename-input">Tag name</label>
        <div className="tags-rename-input-wrap"><span>#</span><input id="tags-rename-input" autoFocus value={renameValue} onChange={event=>{setRenameValue(event.target.value);setRenameError("");}}/></div>
        {renameError&&<p className="tags-modal-error">{renameError}</p>}
        <div className="tags-modal-actions"><button type="button" className="tags-modal-cancel" onClick={()=>setRenameTarget(null)}>Cancel</button><button type="submit" className="tags-modal-confirm">Rename</button></div>
      </form>
    </div>}

    {deleteTarget!==null&&<div className="tags-modal-backdrop" onMouseDown={event=>event.target===event.currentTarget&&setDeleteTarget(null)}>
      <div className="tags-modal">
        <h2>Delete #{deleteTarget}?</h2>
        <p>This removes this tag from every matching document, including its child tags.</p>
        <div className="tags-modal-actions"><button type="button" className="tags-modal-cancel" onClick={()=>setDeleteTarget(null)}>Cancel</button><button type="button" className="tags-modal-danger" onClick={()=>{onDeleteTag(deleteTarget);setDeleteTarget(null);}}>Delete</button></div>
      </div>
    </div>}
  </section>;
}
