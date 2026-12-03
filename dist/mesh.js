export function createMesh(heights,n,width,depth,{exaggeration=1,base=0,closed=false}={}) {
  if(heights.length!==(n+1)**2 || !heights.every(Number.isFinite)) throw Error('Invalid elevation grid');
  const min=Math.min(...heights), vertices=[],faces=[];
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) vertices.push([(i/n-.5)*width,(.5-j/n)*depth,(heights[j*(n+1)+i]-min)*exaggeration+base]);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){const a=j*(n+1)+i;faces.push([a,a+n+1,a+n+2,a+1]);}
  if(closed){
    const bottom=vertices.length;
    for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) vertices.push([(i/n-.5)*width,(.5-j/n)*depth,0]);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=bottom+j*(n+1)+i;faces.push([a,a+1,a+n+2,a+n+1]);}
    const ring=[];
    for(let i=0;i<n;i++)ring.push(i);
    for(let j=0;j<n;j++)ring.push(j*(n+1)+n);
    for(let i=n;i>0;i--)ring.push(n*(n+1)+i);
    for(let j=n;j>0;j--)ring.push(j*(n+1));
    for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];faces.push([a,b,b+bottom,a+bottom]);}
  }
  return {vertices,faces,min,n,width,depth,closed};
}
export function triangles(faces){return faces.flatMap(f=>f.length===3?[f]:[[f[0],f[1],f[2]],[f[0],f[2],f[3]]]);}
export function obj(mesh,quads=true,scale=1,metadata=''){
  return ['# Terrain Studio | Z up | '+metadata,'o Terrain',...mesh.vertices.map(v=>'v '+v.map(x=>(x*scale).toFixed(6)).join(' ')),...(quads?mesh.faces:triangles(mesh.faces)).map(f=>'f '+f.map(i=>i+1).join(' '))].join('\n')+'\n';
}
export function stl(mesh,scale=1){
 const tris=triangles(mesh.faces),buffer=new ArrayBuffer(84+tris.length*50),v=new DataView(buffer);v.setUint32(80,tris.length,true);
 tris.forEach((f,i)=>{let p=84+i*50;const a=mesh.vertices[f[0]],b=mesh.vertices[f[1]],c=mesh.vertices[f[2]],u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]);let norm=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],len=Math.hypot(...norm)||1;for(const x of norm){v.setFloat32(p,x/len,true);p+=4;}for(const point of [a,b,c])for(const x of point){v.setFloat32(p,x*scale,true);p+=4;}});return buffer;
}
export function lonToTile(lon,z){return(lon+180)/360*2**z;}
export function latToTile(lat,z){return(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*2**z;}
export function decode(r,g,b){return r*256+g+b/256-32768;}
