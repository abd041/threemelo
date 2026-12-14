import {defaults,type Design} from './config.ts';
export type Template={id:string;name:string;category:string;design:Design};
type Spec=[string,string,Design['shape'],number,number,string,string,Design['style']?,Design['mount']?];
const specs:Spec[]=[
 ['Executive desk','Professional','rounded',180,54,'lora','#263b65','raised','angled'],
 ['Corporate office','Professional','rectangle',180,48,'barlow','#333747'],
 ['Minimal business','Professional','stadium',150,38,'dmSans','#222b33'],
 ['Modern professional','Professional','hexagon',170,48,'spacegrotesk','#7553bd'],
 ['Elegant serif','Professional','plaque',180,65,'playfairdisplay','#443044','engraved'],
 ['Company branding','Professional','rounded',190,60,'montserrat','#183f48'],
 ['Teacher desk','Education','rounded',165,55,'breeSerif','#27634d','raised','freestanding'],
 ['Classroom door','Education','rectangle',200,65,'barlow','#254e83','raised','wall'],
 ['Student nameplate','Education','stadium',100,36,'nunito','#5c4ca0'],
 ['Library label','Education','arch',140,60,'lora','#65523b','engraved'],
 ['School office','Education','octagon',180,60,'titilliumweb','#214c4c'],
 ['Bedroom door','Home','oval',150,65,'quicksand','#81466b'],
 ['Family nameplate','Home','arch',190,80,'amiri','#3f5955'],
 ['Minimal home sign','Home','rounded',140,42,'alata','#3c4248','engraved'],
 ['Personalized gift','Home','shield',130,80,'pacifico','#754579'],
 ['Decorative plaque','Home','plaque',175,65,'abrilfatface','#664a35'],
 ['Maker studio','Workshop','hexagon',170,55,'aldrich','#3b4f66'],
 ['Workshop label','Workshop','rectangle',130,40,'anton','#684726','engraved'],
 ['Toolbox plate','Workshop','rounded',110,38,'bebasneue','#37464d','raised','magnetic'],
 ['Equipment label','Workshop','octagon',135,40,'abel','#4a4d52'],
 ['Garage sign','Workshop','trapezoid',200,70,'bangers','#5b3843'],
 ['Reception desk','Business','rounded',200,60,'raleway','#263b65','raised','pedestal'],
 ['Conference room','Business','rectangle',190,65,'dmSans','#3c505f','engraved','wall'],
 ['Employee door sign','Business','stadium',180,48,'barlow','#44503b'],
 ['Counter display','Business','trapezoid',165,60,'oswald','#4c3567','raised','detachable'],
 ['Department sign','Business','octagon',200,65,'rubik','#314b5e'],
 ['Retro lettering','Creative','plaque',170,65,'bangers','#713d53','raised'],
 ['Geometric badge','Creative','circle',90,90,'aldrich','#276268'],
 ['Bold typography','Creative','rectangle',180,50,'alfaslabone','#434064'],
 ['Two-color inlay','Creative','rounded',165,50,'barlow','#244f62','flush'],
 ['Modern curved','Creative','oval',180,70,'josefinsans','#4f4872','insert'],
 ['Contour lettering','Creative','text-contour',160,45,'acme','#624837']
];
export const templates:Template[]=specs.map(([name,category,shape,width,height,font,base,style='raised',mount='flat'],i)=>{
 const design=structuredClone(defaults);Object.assign(design,{name,shape,width,height,base,style,mount,holeSpacing:width-30,standWidth:width*.7,border:i%4===0?.8:0});design.lines[0].font=font.toLowerCase();design.lines[0].text=category==='Education'?'SAM TAYLOR':category==='Home'?'WELCOME HOME':category==='Workshop'?'MAKER SPACE':'ALEX MORGAN';design.lines[1].text=category==='Education'?'LEARN • CREATE':category==='Home'?'THE MORGAN FAMILY':category==='Workshop'?'TOOLS & IDEAS':'DESIGN STUDIO';design.lines[0].size=14;design.lines[1].size=5;
 if(shape==='text-contour'){design.lines[1].visible=false;design.padding=5;}
 if(shape==='circle'){design.lines[0].text='CREATE';design.lines[1].text='EVERY DAY';}
 if(name==='Company branding'){design.logo.icon='diamond';design.logo.x=-75;design.logo.width=10;design.lines.forEach(l=>l.x=8);}
 return {id:`template-${i+1}`,name,category,design};
});
