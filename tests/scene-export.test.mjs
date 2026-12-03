import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneFeatures,sceneOBJ,zipFiles,meters} from '../dist/scene-export.js';
import {createMesh} from '../dist/mesh.js';
import {solidify,pointIn} from '../dist/geometry.js';
import {execFileSync} from 'node:child_process';
const bounds={west:0,east:1,south:0,north:1},ring=[[-40,-40],[40,-40],[40,40],[0,10],[-40,40]];
const way=(id,tags,coords)=>({type:'way',id,tags,geometry:coords.map(([lon,lat])=>({lon,lat}))});
const fixtures=[way(1,{building:'yes',height:'30 ft'},[[.1,.1],[.3,.1],[.3,.3],[.1,.3],[.1,.1]]),way(2,{highway:'residential',width:'8'},[[0,.5],[1,.5]]),{type:'node',id:3,lon:.6,lat:.4,tags:{natural:'tree',height:'10'}}];
const opts={bounds,width:100,depth:100,ring,layers:{buildings:true,roads:true,trees:true},height:(x,y)=>10+x*.1+y*.05,spacing:10};
test('OSM context exports clipped buildings, finite-width draped roads and sized trees',()=>{
 const r=sceneFeatures(fixtures,opts);assert.deepEqual(r.counts,{buildings:1,roads:1,trees:1});assert.equal(r.parts.length,4);assert.deepEqual(r.skipped,[]);
 for(const p of r.parts)for(const v of p.mesh.vertices){assert(v.every(Number.isFinite));assert(pointIn(v,ring));}
 const road=r.parts.find(p=>p.material==='roads');assert.equal(Math.max(...road.mesh.vertices.map(v=>v[1]))-Math.min(...road.mesh.vertices.map(v=>v[1])),8);for(const v of road.mesh.vertices)assert(Math.abs(v[2]-opts.height(v[0],v[1])-.3)<1e-5);
 const building=r.parts[0];assert(Math.abs(Math.max(...building.mesh.vertices.map(v=>v[2]))-(opts.height(-20,-20)+9.144))<1e-5);
});
test('disabled layers are omitted and malformed building ways are reported',()=>{assert.equal(sceneFeatures(fixtures,{...opts,layers:{}}).parts.length,0);const r=sceneFeatures([way(6,{building:'yes'},[[.1,.1],[.3,.3],[.4,.5]])],opts);assert.deepEqual(r.skipped,['way_6']);assert.equal(meters('10 ft',1),3.048);});
test('OBJ keeps terrain quads, scales all objects equally and textures only terrain top',()=>{
 const surface=createMesh([0,1,2,3],1,100,100,{base:5}),mesh=solidify(surface,5),parts=sceneFeatures(fixtures,opts).parts;
 const r=sceneOBJ(mesh,parts,{width:100,depth:100,topFaces:1,textured:true,scale:.1});const lines=r.obj.split('\n'),vs=lines.filter(l=>l.startsWith('v ')),uvs=lines.filter(l=>l.startsWith('vt ')),faces=lines.filter(l=>l.startsWith('f '));
 assert.equal(vs.length,mesh.vertices.length+parts.reduce((a,p)=>a+p.mesh.vertices.length,0));assert.equal(uvs.length,mesh.vertices.length);assert.equal(faces[0].split(' ').length,5);assert(faces[0].includes('/'));assert(faces.slice(1).every(l=>!l.includes('/')));assert.equal(Number(vs[0].split(' ')[1]),-5);assert.match(r.mtl,/map_Kd imagery.png/);
 for(const f of faces)for(const token of f.split(' ').slice(1)){const [v,vt]=token.split('/').map(Number);assert(v>=1&&v<=vs.length);if(vt)assert(vt<=uvs.length);}
 const second=sceneOBJ(mesh,[],{width:100,depth:100,quads:false});assert(!second.obj.includes('vt '));assert(!second.mtl.includes('map_Kd'));assert(second.obj.split('\n').filter(l=>l.startsWith('f ')).every(l=>l.split(' ').length===4));
});
test('OBJ UV north/south orientation matches image top/bottom',()=>{const mesh=createMesh([0,0,0,0],1,100,100);const r=sceneOBJ(mesh,[],{width:100,depth:100,textured:true});const uv=r.obj.split('\n').filter(l=>l.startsWith('vt ')).map(l=>l.split(' ').slice(1).map(Number));mesh.vertices.forEach((v,i)=>assert.equal(uv[i][1],v[1]>0?1:0));});
test('ZIP opens in standard archive reader with matching CRCs and lossless binary assets',()=>{const bytes=zipFiles({'terrain.obj':'mtllib terrain.mtl\no terrain\n','terrain.mtl':'newmtl imagery\nmap_Kd imagery.png\n','imagery.png':new Uint8Array([137,80,78,71,0,255,128])});const result=execFileSync('python',['-c','import sys,io,zipfile,json; z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); assert z.testzip() is None; print(json.dumps({"names":z.namelist(),"image":list(z.read("imagery.png"))}))'],{input:bytes});const data=JSON.parse(result);assert.deepEqual(data.names,['terrain.obj','terrain.mtl','imagery.png']);assert.deepEqual(data.image,[137,80,78,71,0,255,128]);});
