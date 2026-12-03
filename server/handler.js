export async function handleAPI(request){
 const url=new URL(request.url);if(url.pathname!=='/api/dem')return null;
 if(request.method!=='GET')return new Response('GET required',{status:405});
 const dataset=url.searchParams.get('dataset'),lat=Number(url.searchParams.get('lat')),lon=Number(url.searchParams.get('lon'));
 if(!['cop30','cop90'].includes(dataset)||!Number.isInteger(lat)||!Number.isInteger(lon)||lat< -90||lat>89||lon< -180||lon>179)return new Response('Invalid tile',{status:400});
 const range=request.headers.get('range'),match=range?.match(/^bytes=(\d+)-(\d+)$/);
 if(!match||+match[2]<+match[1]||+match[2]-match[1]>4194304)return new Response('A byte range of at most 4 MB is required',{status:400});
 const tile=`Copernicus_DSM_COG_${dataset==='cop30'?'10':'30'}_${lat>=0?'N':'S'}${String(Math.abs(lat)).padStart(2,'0')}_00_${lon>=0?'E':'W'}${String(Math.abs(lon)).padStart(3,'0')}_00_DEM`;
 try{const response=await fetch(`https://copernicus-dem-${dataset==='cop30'?'30':'90'}m.s3.amazonaws.com/${tile}/${tile}.tif`,{headers:{Range:range},signal:AbortSignal.timeout(25000)});if(response.status!==206)return new Response('Elevation tile unavailable; try Mapzen or another dataset.',{status:response.status===404?404:502});const headers=new Headers({'Content-Type':'image/tiff','Cache-Control':'public, max-age=86400','Accept-Ranges':'bytes'});for(const key of ['Content-Range','Content-Length'])if(response.headers.has(key))headers.set(key,response.headers.get(key));return new Response(response.body,{status:206,headers});}catch{return new Response('Elevation provider unavailable',{status:502});}
}
