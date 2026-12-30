import {useState} from "react";
import {ArrowLeft, Copy, FileText, MoreHorizontal, Plus, Trash2} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

export type TemplateDocument = {
  id:string;
  title:string;
  emoji:string;
  excerpt:string;
};

type Props = {
  templates:TemplateDocument[];
  onCreateTemplate:()=>void;
  onOpenTemplate:(id:string)=>void;
  onUseTemplate:(id:string)=>void;
  onDuplicateTemplate:(id:string)=>void;
  onMoveTemplate:(id:string)=>void;
  onDeleteTemplate:(id:string)=>void;
  onCreateFromPreset:(title:string,content:string)=>void;
};

const galleryTemplates = [
  {
    title:"Meeting Notes",
    description:"Capture the agenda, discussion and follow-ups.",
    content:"Date:\nAttendees:\n\nAgenda\n\nNotes\n\nAction items\n- [ ] "
  },
  {
    title:"Weekly Update",
    description:"Share progress, priorities and blockers.",
    content:"Week of:\n\nHighlights\n\nIn progress\n\nNext week\n\nBlockers"
  },
  {
    title:"Project Brief",
    description:"Set out the goals, scope and success criteria.",
    content:"Overview\n\nGoals\n\nScope\n\nTimeline\n\nOwners\n\nSuccess criteria"
  },
  {
    title:"Journal",
    description:"A space for daily thoughts and reflections.",
    content:"Date:\n\nToday\n\nWhat went well\n\nWhat I learned\n\nTomorrow"
  },
  {
    title:"Planning",
    description:"Collect priorities and next steps.",
    content:"Focus\n\nPriorities\n- [ ] \n\nNotes\n\nNext steps"
  }
];

export function TemplatesView({
  templates,onCreateTemplate,onOpenTemplate,onUseTemplate,onDuplicateTemplate,onMoveTemplate,onDeleteTemplate,onCreateFromPreset
}:Props) {
  const [galleryOpen,setGalleryOpen]=useState(false);

  return <section className="craft-templates-view">
    <header className="craft-templates-header">
      <div className="craft-templates-title">
        {galleryOpen&&<button type="button" className="craft-templates-back" onClick={()=>setGalleryOpen(false)} aria-label="Back to My Templates"><ArrowLeft size={17}/></button>}
        <h1>{galleryOpen?"Template Gallery":"My Templates"}</h1>
        {!galleryOpen&&<button type="button" className="craft-templates-add" onClick={onCreateTemplate} aria-label="New Template" title="New Template"><Plus size={16}/></button>}
      </div>
      {!galleryOpen&&<button type="button" className="craft-templates-gallery-button" onClick={()=>setGalleryOpen(true)}>Open Gallery</button>}
    </header>

    {galleryOpen?<>
      <div className="craft-templates-gallery">
        {galleryTemplates.map(item=><button
          type="button"
          key={item.title}
          className="craft-template-gallery-item"
          onClick={()=>{onCreateFromPreset(item.title,item.content);setGalleryOpen(false);}}
        >
          <span className="craft-template-gallery-preview"><i/><i/><i/><i/></span>
          <span className="craft-template-gallery-name">{item.title}</span>
          <span className="craft-template-gallery-description">{item.description}</span>
        </button>)}
      </div>
    </>:templates.length===0?(
      <div className="craft-templates-empty">
        <FileText size={22}/>
        <span>No templates yet</span>
        <button type="button" onClick={onCreateTemplate}>New Template</button>
      </div>
    ):(
      <div className="craft-templates-grid">
        {templates.map(template=><article className="craft-template-card" key={template.id}>
          <button type="button" className="craft-template-card-open" onClick={()=>onOpenTemplate(template.id)}>
            <span className="craft-template-card-preview">
              <span className="craft-template-preview-title">{template.emoji} {template.title}</span>
              <i/><i/><i/><i/>
            </span>
            <span className="craft-template-card-title">{template.title}</span>
          </button>
          <div className="craft-template-card-actions">
            <button type="button" className="craft-template-use" onClick={()=>onUseTemplate(template.id)}>Use Template</button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="craft-template-more" aria-label={"More actions for "+template.title} title="More"><MoreHorizontal size={16}/></button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={()=>onOpenTemplate(template.id)}>Edit</DropdownMenuItem>
                <DropdownMenuItem onSelect={()=>onUseTemplate(template.id)}>Use Template</DropdownMenuItem>
                <DropdownMenuItem onSelect={()=>onDuplicateTemplate(template.id)}><Copy size={14}/> Duplicate</DropdownMenuItem>
                <DropdownMenuItem onSelect={()=>onMoveTemplate(template.id)}>Move out of My Templates</DropdownMenuItem>
                <DropdownMenuSeparator/>
                <DropdownMenuItem className="text-red-600 focus:text-red-600" onSelect={()=>onDeleteTemplate(template.id)}><Trash2 size={14}/> Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </article>)}
      </div>
    )}
  </section>;
}
