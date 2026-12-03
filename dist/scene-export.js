import {prism,combine,cropSurface,pointIn,validRing} from './geometry.js';
import {triangles} from './mesh.js';
const pc=globalThis.polygonClipping;
export const featureColors={buildings:0xd4b995,roads:0xaaa49b,trunks:0x80634b,trees:0x527b59};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function meters(value,fallback){const n=parseFloat(value);return Number.isFinite(n)&&n>0?n*(/ft|feet|'/.test(String(value))?.3048:1):fallback;}
// All features use the terrain's local meter coordinates; estimated dimensions stay in meters.
export function sceneFeatures(elements,{bounds,width,depth,ring,layers,height,spacing=20}){
 const mask=ring||[[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]],parts=[],counts={buildings:0,roads:0,trees:0},skipped=[];
 const xy=(lon,lat)=>[((lon-bounds.west)/(bounds.east-bounds.west)-.5)*width,((lat-bounds.south)/(bounds.north-bounds.south)-.5)*depth];
 const add=(name,material,mesh)=>{if(mesh.faces.length)parts.push({name,material,mesh});};
 for(const e of elements||[]){const t=e.tags||{},p=(e.geometry||[]).map(v=>xy(v.lon,v.lat)),id=e.type+'_'+e.id;
  try{
   if(layers.buildings&&t.building&&t.building!=='no'){
    if(p.length<4||Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])>.01||!validRing(p.slice(0,-1))){skipped.push(id);continue;}
    const polygons=pc.intersection([p],[mask]),meshes=[],h=clamp(meters(t.height,parseFloat(t['building:levels'])*3||9),2,400);
    for(const poly of polygons){const heights=poly.flat().map(v=>height(...v));meshes.push(prism(poly,Math.min(...heights)-.1,Math.max(...heights)+h));}
    const mesh=combine(meshes);if(mesh.faces.length){add('building_'+e.id,'buildings',mesh);counts.buildings++;}
   }
   if(layers.roads&&t.highway&&p.length>1){
    const fallback=['footway','path','steps','cycleway'].includes(t.highway)?2:['motorway','trunk'].includes(t.highway)?12:6;
    const w=clamp(meters(t.width,parseFloat(t.lanes)*3||fallback),.5,50),vertices=[],faces=[];
    for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.001)continue;const steps=Math.min(2048,Math.max(1,Math.ceil(len/Math.max(2,Math.min(20,spacing))))),nx=-dy/len*w/2,ny=dx/len*w/2;
     const start=vertices.length;for(let k=0;k<=steps;k++){const x=a[0]+dx*k/steps,y=a[1]+dy*k/steps;vertices.push([x+nx,y+ny,height(x+nx,y+ny)+.3],[x-nx,y-ny,height(x-nx,y-ny)+.3]);}for(let k=0;k<steps;k++){const j=start+k*2;faces.push([j,j+1,j+3],[j,j+3,j+2]);}
    }
    const mesh=cropSurface({vertices,faces,closed:false},mask);if(mesh.faces.length){add('road_'+e.id,'roads',mesh);counts.roads++;}
   }
   if(layers.trees&&t.natural==='tree'&&Number.isFinite(e.lon)&&Number.isFinite(e.lat)){
    const [x,y]=xy(e.lon,e.lat);if(!pointIn([x,y],mask))continue;
    const h=clamp(meters(t.height,8),1,80),r=clamp(meters(t.diameter_crown,h*.65)/2,.3,20),z=height(x,y),circle=Array.from({length:10},(_,i)=>[x+Math.cos(i*Math.PI/5)*r,y+Math.sin(i*Math.PI/5)*r]);
    // Clip the crown footprint as well, so no tree geometry extends beyond the selection.
    const crowns=pc.intersection([circle],[mask]).map(poly=>{const m=prism(poly,z+h*.3,z+h);for(const v of m.vertices)if(v[2]>z+h*.5){v[0]=x+(v[0]-x)*.08;v[1]=y+(v[1]-y)*.08;}return m;});
    const trunkRing=circle.map(v=>[x+(v[0]-x)*.1,y+(v[1]-y)*.1]);
    const trunks=pc.intersection([trunkRing],[mask]).map(poly=>prism(poly,z-.1,z+h*.4));
    add('tree_'+e.id+'_trunk','trunks',combine(trunks));add('tree_'+e.id+'_crown','trees',combine(crowns));if(crowns.length)counts.trees++;
   }
  }catch(error){skipped.push(id);}
 }
 return{parts,counts,skipped,note:'OSM building ways and mapped tree nodes only. Missing heights, crown diameters and road widths are estimated. Roads are draped open surfaces; bridges and tunnels are not reconstructed. Objects are separate, not boolean-unioned with terrain.'};
}
export function sceneOBJ(mesh,parts,{scale=1,quads=true,width,depth,topFaces=mesh.faces.length,textured=false,units='m'}={}){
 const rows=['# Terrain Studio | X east, Y north, Z up | units: '+units,'mtllib terrain.mtl','o terrain'];let offset=0;
 for(const v of mesh.vertices)rows.push('v '+v.map(x=>(x*scale).toFixed(6)).join(' '));
 if(textured)for(const v of mesh.vertices)rows.push('vt '+(v[0]/width+.5).toFixed(8)+' '+(v[1]/depth+.5).toFixed(8));
 let material='';mesh.faces.forEach((f,i)=>{const uv=textured&&i<topFaces,next=uv?'imagery':'terrain';if(material!==next){rows.push('usemtl '+next);material=next;}for(const face of quads?[f]:triangles([f]))rows.push('f '+face.map(v=>uv?`${v+1}/${v+1}`:v+1).join(' '));});offset=mesh.vertices.length;
 for(const part of parts){rows.push('o '+part.name,'usemtl '+part.material);for(const v of part.mesh.vertices)rows.push('v '+v.map(x=>(x*scale).toFixed(6)).join(' '));for(const f of triangles(part.mesh.faces))rows.push('f '+f.map(i=>i+offset+1).join(' '));offset+=part.mesh.vertices.length;}
 const colors={terrain:0xc8c4b4,...featureColors},materials=Object.entries(colors).map(([name,c])=>`newmtl ${name}\nKd ${[(c>>16)&255,(c>>8)&255,c&255].map(v=>(v/255).toFixed(5)).join(' ')}\nKa 0.1 0.1 0.1\nd 1\nillum 1`);
 if(textured)materials.push('newmtl imagery\nKd 1 1 1\nKa 0.1 0.1 0.1\nd 1\nillum 1\nmap_Kd imagery.png');
 return{obj:rows.join('\n')+'\n',mtl:materials.join('\n\n')+'\n'};
}
// ZIP STORE keeps PNGs lossless and is supported by ordinary archive tools, with no runtime dependency.
export function zipFiles(files){const enc=new TextEncoder(),local=[],central=[];let offset=0;
 const crc=data=>{let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 for(const [name,value]of Object.entries(files)){const n=enc.encode(name),data=typeof value==='string'?enc.encode(value):value,checksum=crc(data),header=new Uint8Array(30+n.length),v=new DataView(header.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,checksum,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);header.set(n,30);local.push(header,data);
 const c=new Uint8Array(46+n.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint16(14,33,true);w.setUint32(16,checksum,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);c.set(n,46);central.push(c);offset+=header.length+data.length;}
 const size=central.reduce((a,b)=>a+b.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);const out=new Uint8Array(offset+size+22);let p=0;for(const b of [...local,...central,end]){out.set(b,p);p+=b.length;}return out;
}
