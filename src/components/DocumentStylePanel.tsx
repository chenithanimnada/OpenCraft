import type {CSSProperties} from "react";

export type DocumentStyle={
 fontFamily:"sans"|"serif"|"mono"|"rounded";
 fontSize:"small"|"medium"|"large";
 pageWidth:"narrow"|"standard"|"wide";
 background:string;
 textColor:string;
};
export const defaultDocumentStyle:DocumentStyle={
 fontFamily:"sans",
 fontSize:"medium",
 pageWidth:"standard",
 background:"",
 textColor:""
};
type Props={value:DocumentStyle;onChange:(value:DocumentStyle)=>void};
const fontOptions=[
 {value:"sans",label:"Sans",sample:"Ag",family:'Inter, ui-sans-serif, system-ui, sans-serif'},
 {value:"serif",label:"Serif",sample:"Ag",family:'Georgia, "Times New Roman", serif'},
 {value:"rounded",label:"Rounded",sample:"Ag",family:'ui-rounded, "SF Pro Rounded", system-ui, sans-serif'},
 {value:"mono",label:"Mono",sample:"Ag",family:'ui-monospace, SFMono-Regular, Menlo, monospace'}
] as const;
const backgrounds=[
 {label:"Warm paper",background:"#f3eee4",textColor:"#29251f",swatch:"#f3eee4"},
 {label:"Pure white",background:"#ffffff",textColor:"#252525",swatch:"#ffffff"},
 {label:"Midnight",background:"#24232d",textColor:"#f4f1fb",swatch:"#24232d"},
 {label:"Sage",background:"#e9efe8",textColor:"#29372d",swatch:"#e9efe8"},
 {label:"Blush",background:"#f4e8e9",textColor:"#4b3037",swatch:"#f4e8e9"},
 {label:"Lavender",background:"linear-gradient(135deg,#e5e8f7 0%,#f0e7f1 52%,#f5eadf 100%)",textColor:"#302d43",swatch:"linear-gradient(135deg,#e5e8f7 0%,#f0e7f1 52%,#f5eadf 100%)"},
 {label:"Ocean",background:"linear-gradient(135deg,#243c58 0%,#426f83 100%)",textColor:"#f5f8fb",swatch:"linear-gradient(135deg,#243c58 0%,#426f83 100%)"}
];
const textColors=[
 {label:"Default",value:"",swatch:"linear-gradient(135deg,#333 0%,#333 48%,#e9e9e9 50%,#e9e9e9 100%)"},
 {label:"Ink",value:"#252525",swatch:"#252525"},
 {label:"Slate",value:"#596574",swatch:"#596574"},
 {label:"Blue",value:"#365e95",swatch:"#365e95"},
 {label:"Plum",value:"#794b6c",swatch:"#794b6c"},
 {label:"Light",value:"#f7f5f1",swatch:"#f7f5f1"}
];
function suggestedTextColor(hex:string){
 const match=hex.match(/^#([0-9a-f]{6})$/i);
 if(!match)return "#252525";
 const n=parseInt(match[1],16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;
 const lum=(0.2126*r+0.7152*g+0.0722*b)/255;
 return lum<0.47?"#f6f4f0":"#252525";
}
export function DocumentStylePanel({value,onChange}:Props){
 const update=(patch:Partial<DocumentStyle>)=>onChange({...defaultDocumentStyle,...value,...patch});
 const customBackground=/^#[0-9a-f]{6}$/i.test(value.background)?value.background:"#ffffff";
 const customText=/^#[0-9a-f]{6}$/i.test(value.textColor)?value.textColor:"#252525";
 return <div className="inspector-body document-style-panel">
  <div className="style-panel-heading"><span>PAGE STYLE</span><button type="button" onClick={()=>onChange({...defaultDocumentStyle})}>Reset</button></div>
  <section className="style-section">
   <p className="inspector-caption">FONT</p>
   <div className="style-font-grid">{fontOptions.map(font=><button type="button" key={font.value} className={"style-font-choice"+(value.fontFamily===font.value?" selected":"")} onClick={()=>update({fontFamily:font.value})} aria-pressed={value.fontFamily===font.value}><span style={{fontFamily:font.family} as CSSProperties}>{font.sample}</span><small>{font.label}</small></button>)}</div>
   <div className="style-section-label">Size</div>
   <div className="style-segment-row">{(["small","medium","large"] as const).map((size,i)=><button type="button" key={size} className={value.fontSize===size?"selected":""} aria-pressed={value.fontSize===size} onClick={()=>update({fontSize:size})}>{["Small","Default","Large"][i]}</button>)}</div>
  </section>
  <section className="style-section">
   <p className="inspector-caption">PAGE WIDTH</p>
   <div className="style-segment-row">{(["narrow","standard","wide"] as const).map((width,i)=><button type="button" key={width} className={value.pageWidth===width?"selected":""} aria-pressed={value.pageWidth===width} onClick={()=>update({pageWidth:width})}>{["Narrow","Default","Wide"][i]}</button>)}</div>
  </section>
  <section className="style-section">
   <div className="style-section-heading"><p className="inspector-caption">BACKGROUND</p><label className="style-custom-color" title="Custom page background"><input type="color" value={customBackground} aria-label="Custom page background" onChange={event=>update({background:event.target.value,textColor:suggestedTextColor(event.target.value)})}/><span>Custom</span></label></div>
   <div className="style-background-grid">{backgrounds.map(option=><button type="button" key={option.label} className={"style-background-choice"+(value.background===option.background?" selected":"")} onClick={()=>update({background:option.background,textColor:option.textColor})} aria-label={option.label} aria-pressed={value.background===option.background} title={option.label}><span style={{background:option.swatch}}/><small>{option.label}</small></button>)}</div>
   <button type="button" className="style-clear-background" onClick={()=>update({background:"",textColor:""})}>Use workspace background</button>
  </section>
  <section className="style-section">
   <div className="style-section-heading"><p className="inspector-caption">TEXT COLOR</p><label className="style-custom-color" title="Custom text color"><input type="color" value={customText} aria-label="Custom text color" onChange={event=>update({textColor:event.target.value})}/><span>Custom</span></label></div>
   <div className="style-text-color-grid">{textColors.map(option=><button type="button" key={option.label} className={"style-text-color"+(value.textColor===option.value?" selected":"")} onClick={()=>update({textColor:option.value})} aria-label={option.label} aria-pressed={value.textColor===option.value} title={option.label}><span style={{background:option.swatch}}/></button>)}</div>
  </section>
  <p className="style-panel-footnote">Changes are saved with this document.</p>
 </div>;
}
