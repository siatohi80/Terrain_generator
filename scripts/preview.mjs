import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {handleAPI} from '../server/handler.js';
const root=path.resolve('dist');
http.createServer(async(req,res)=>{try{const request=new Request('http://127.0.0.1:8766'+req.url,{method:req.method,headers:req.headers});const response=await handleAPI(request);if(response){res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;}const pathname=new URL(request.url).pathname,file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end('Not found');return;}const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png'};res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain','Cache-Control':'no-cache'});res.end(fs.readFileSync(file));}catch(e){console.error(e);res.writeHead(500);res.end('Preview request failed');}}).listen(8766,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:8766'));
