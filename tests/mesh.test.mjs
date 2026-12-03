import test from 'node:test';
import assert from 'node:assert/strict';
import {createMesh,obj,stl,triangles,decode,lonToTile,latToTile} from '../dist/mesh.js';
const n=8,heights=Array.from({length:(n+1)**2},(_,i)=>1500+Math.sin(i)*50);
test('quad OBJ retains four distinct vertices per face',()=>{
 const m=createMesh(heights,n,8000,8000),text=obj(m,true),faces=text.split('\n').filter(s=>s.startsWith('f '));
 assert.equal(faces.length,n*n);for(const f of faces)assert.equal(new Set(f.split(' ').slice(1)).size,4);
 assert.equal(m.vertices.length,(n+1)**2);assert.equal(m.vertices[0][0],-4000);assert.equal(m.vertices[0][1],4000);
});
test('solid is a consistently oriented closed manifold made entirely of quads',()=>{
 const m=createMesh(heights,n,8000,8000,{base:200,closed:true}),edges=new Map();
 for(const f of m.faces){assert.equal(f.length,4);for(let k=0;k<4;k++){let a=f[k],b=f[(k+1)%4],key=[Math.min(a,b),Math.max(a,b)].join(',');let e=edges.get(key)||[];e.push(a<b?1:-1);edges.set(key,e);}}
 for(const e of edges.values()){assert.equal(e.length,2);assert.equal(e[0]+e[1],0);}
 assert.equal(m.vertices.length-edges.size+m.faces.length,2);
 const volume=triangles(m.faces).reduce((sum,[i,j,k])=>{const a=m.vertices[i],b=m.vertices[j],c=m.vertices[k];return sum+(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;},0);
 assert.ok(volume>8000*8000*200);
});
test('binary STL is structurally valid and scales to 150 mm',()=>{
 const m=createMesh(heights,n,8000,8000,{base:200,closed:true}),data=stl(m,150/8000),v=new DataView(data),count=v.getUint32(80,true);assert.equal(count,m.faces.length*2);assert.equal(data.byteLength,84+count*50);
 const xs=[];for(let i=0;i<count;i++){let offset=84+i*50;let normal=[0,4,8].map(k=>v.getFloat32(offset+k,true));assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-5);for(let k=0;k<3;k++)xs.push(v.getFloat32(offset+12+k*12,true));}assert.equal(Math.max(...xs)-Math.min(...xs),150);
});
test('Terrarium decoding and Web Mercator coordinates',()=>{assert.equal(decode(128,0,0),0);assert.equal(decode(129,12,128),268.5);assert.equal(lonToTile(0,4),8);assert.equal(latToTile(0,4),8);});
test('exaggeration changes height, not XY footprint',()=>{const a=createMesh(heights,n,100,100),b=createMesh(heights,n,100,100,{exaggeration:2,base:10});for(let i=0;i<a.vertices.length;i++){assert.equal(a.vertices[i][0],b.vertices[i][0]);assert.equal(a.vertices[i][1],b.vertices[i][1]);assert.equal(a.vertices[i][2]*2+10,b.vertices[i][2]);}});
