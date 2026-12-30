import {BookOpen,FilePlus2,Folder,FolderPlus,Grid2X2,LayoutGrid,List,Star} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Card} from "@/components/ui/card";

export type OverviewDocument = {
  id:string;
  title:string;
  folder:string;
  emoji:string;
  excerpt:string;
  favorite?:boolean;
};

type Props = {
  title:string;
  docs:OverviewDocument[];
  view:"grid"|"waterfall"|"list";
  onViewChange:(view:"grid"|"waterfall"|"list")=>void;
  onCreateDocument:()=>void;
  onCreateFolder:()=>void;
  onShowTemplates:()=>void;
  onOpenDocument:(id:string)=>void;
  onToggleFavorite:(id:string)=>void;
};

const tones=["lavender","peach","sage","butter","aqua","rose"];

function DocumentPreview({doc,tone}:{doc:OverviewDocument;tone:string}) {
  return (
    <div className={"doc-preview tone-"+tone}>
      <div className="doc-preview-sheet">
        <div className="doc-preview-kicker">
          <span className="doc-preview-icon">{doc.emoji}</span>
          <span>{doc.folder||"Unsorted"}</span>
        </div>
        <h3>{doc.title}</h3>
        <p>{doc.excerpt||"A blank page, ready for your thoughts."}</p>
        <div className="doc-preview-lines" aria-hidden="true">
          <i/><i/><i/>
        </div>
      </div>
    </div>
  );
}

export function DocumentsOverview({
  title,docs,view,onViewChange,onCreateDocument,onCreateFolder,onShowTemplates,onOpenDocument,onToggleFavorite
}:Props) {
  const pageTitle=title==="Starred"?"Starred":title==="Unsorted"?"Unsorted":"All Docs";
  return (
    <section className="documents-overview">
      <div className="docs-page-heading">
        <div className="docs-page-title">
          <span className="docs-space-label">MY SPACE</span>
          <h1>{pageTitle}</h1>
        </div>
        <div className="docs-create-actions">
          <Button variant="outline" className="docs-create-button" onClick={onCreateDocument}>
            <FilePlus2 size={16}/> Document
          </Button>
          <Button variant="outline" className="docs-create-button" onClick={onCreateFolder}>
            <FolderPlus size={16}/> Folder
          </Button>
          <Button variant="outline" className="docs-create-button" onClick={onShowTemplates}>
            <BookOpen size={16}/> Templates
          </Button>
        </div>
      </div>

      <div className="docs-toolbar">
        <div className="docs-result-count">{docs.length} {docs.length===1?"document":"documents"}</div>
        <div className="docs-toolbar-actions">
          <span className="docs-sort-label">Sort by <b>Last edited</b></span>
          <div className="docs-view-switch" role="group" aria-label="Document view">
            <button className={view==="grid"?"selected":""} onClick={()=>onViewChange("grid")} title="Grid view" aria-label="Grid view"><Grid2X2 size={16}/></button>
            <button className={view==="waterfall"?"selected":""} onClick={()=>onViewChange("waterfall")} title="Waterfall view" aria-label="Waterfall view"><LayoutGrid size={16}/></button>
            <button className={view==="list"?"selected":""} onClick={()=>onViewChange("list")} title="List view" aria-label="List view"><List size={16}/></button>
          </div>
        </div>
      </div>

      {docs.length===0?(
        <div className="docs-empty-state">
          <div className="docs-empty-icon"><Folder size={22}/></div>
          <h2>No documents here yet</h2>
          <p>Create a document or choose a template to get started.</p>
          <Button onClick={onCreateDocument}><FilePlus2 size={15}/> New document</Button>
        </div>
      ):(
        <div className={"document-gallery document-gallery--"+view}>
          {docs.map((doc,index)=>{
            const tone=tones[index%tones.length];
            return (
              <Card className="document-card" key={doc.id} data-tone={tone}>
                <button className="doc-card-open" onClick={()=>onOpenDocument(doc.id)} aria-label={"Open "+doc.title}>
                  <DocumentPreview doc={doc} tone={tone}/>
                  <div className="doc-card-details">
                    <div className="doc-card-title-row">
                      <h2>{doc.title}</h2>
                      <span className="doc-card-folder"><Folder size={12}/>{doc.folder||"Unsorted"}</span>
                    </div>
                    <span className="doc-card-updated">Updated recently</span>
                  </div>
                </button>
                <button
                  className={"doc-card-favorite "+(doc.favorite?"is-favorite":"")}
                  onClick={()=>onToggleFavorite(doc.id)}
                  aria-label={doc.favorite?"Remove from Starred":"Add to Starred"}
                  title={doc.favorite?"Remove from Starred":"Add to Starred"}
                >
                  <Star size={15} fill={doc.favorite?"currentColor":"none"}/>
                </button>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
