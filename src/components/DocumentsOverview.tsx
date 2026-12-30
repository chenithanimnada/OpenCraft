import {BookOpen,ChevronRight,FileText,Folder,Grid2X2,LayoutGrid,List,Star} from "lucide-react";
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
  starredFolders?:{id:string;name:string}[];
  onOpenFolder?:(name:string)=>void;
};

const tones=["paper"];

function DocumentPreview({doc,tone}:{doc:OverviewDocument;tone:string}) {
  return (
    <div className={"doc-preview tone-"+tone}>
      <div className="doc-preview-sheet">
        <div className="doc-preview-kicker">
          <span className="doc-preview-icon">{doc.emoji}</span>
          <span className="doc-preview-folder">{doc.folder||"Unsorted"}</span>
        </div>
        <h3>{doc.title}</h3>
        <p>{doc.excerpt||" "}</p>
        <div className="doc-preview-lines" aria-hidden="true">
          <i/><i/><i/>
        </div>
      </div>
    </div>
  );
}

export function DocumentsOverview({
  title,docs,view,onViewChange,onCreateDocument,onCreateFolder,onShowTemplates,onOpenDocument,onToggleFavorite,starredFolders=[],onOpenFolder
}:Props) {
  const pageTitle=title==="Starred"?"Starred":title==="Unsorted"?"Unsorted":"All Docs";
  return (
    <section className="documents-overview">
      <div className="docs-page-heading">
        <div className="docs-page-title">
          <h1>{pageTitle}</h1>
        </div>
        <div className="docs-create-actions">
          <Button variant="outline" className="docs-create-button" onClick={onCreateDocument}>
            <FileText size={16}/> Document
          </Button>
          <Button variant="outline" className="docs-create-button" onClick={onCreateFolder}>
            <Folder size={16}/> Folder
          </Button>
          <Button variant="outline" className="docs-create-button" onClick={onShowTemplates}>
            <BookOpen size={16}/> Templates
          </Button>
        </div>
      </div>

      <div className="docs-toolbar">
        <div className="docs-toolbar-actions">
          <div className="docs-view-switch" role="group" aria-label="Document view">
            <button className={view==="grid"?"selected":""} onClick={()=>onViewChange("grid")} title="Grid view" aria-label="Grid view"><Grid2X2 size={16}/></button>
            <button className={view==="waterfall"?"selected":""} onClick={()=>onViewChange("waterfall")} title="Waterfall view" aria-label="Waterfall view"><LayoutGrid size={16}/></button>
            <button className={view==="list"?"selected":""} onClick={()=>onViewChange("list")} title="List view" aria-label="List view"><List size={16}/></button>
          </div>
        </div>
      </div>

      {title==="Starred"&&starredFolders.length>0&&(
        <section className="starred-folders-section" aria-label="Starred folders">
          <h2>Folders</h2>
          <div className="starred-folder-grid">
            {starredFolders.map(folder=>(
              <button type="button" className="starred-folder-card" key={folder.id} onClick={()=>onOpenFolder?.(folder.name)}>
                <span className="starred-folder-icon"><Folder size={18}/></span>
                <span className="starred-folder-name">{folder.name}</span>
                <ChevronRight size={15} className="starred-folder-chevron"/>
              </button>
            ))}
          </div>
        </section>
      )}
      {docs.length===0&&!(title==="Starred"&&starredFolders.length>0)?(
        <div className="docs-empty-state">
          <div className="docs-empty-icon"><Folder size={22}/></div>
          <h2>{title==="Starred"&&starredFolders.length>0?"No starred documents":"No documents yet"}</h2>
          {title!=="Starred"&&<Button onClick={onCreateDocument}><FileText size={15}/> Create document</Button>}
        </div>
      ):(
        <div className={"document-gallery document-gallery--"+view}>
          {docs.map((doc,index)=>{
            const tone=tones[index%tones.length];
            return (
              <Card className="document-card" key={doc.id} data-tone={tone}>
                <button className="doc-card-open" onClick={()=>onOpenDocument(doc.id)} aria-label={"Open "+doc.title}>
                  {view==="list"?(
                    <div className="doc-list-content">
                      <span className={"doc-list-icon tone-"+tone}>{doc.emoji}</span>
                      <span className="doc-list-text">
                        <strong>{doc.title}</strong>
                        <small>{doc.folder||"Unsorted"}</small>
                      </span>
                    </div>
                  ):(
                    <DocumentPreview doc={doc} tone={tone}/>
                  )}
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
