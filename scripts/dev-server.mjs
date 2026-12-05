// Local-only StudyNaija test server. Never deploy or expose to a public network.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import worker from '../dist/server/index.js';

const root=resolve(import.meta.dirname,'..');
const local=resolve(root,'.local');
mkdirSync(local,{recursive:true});
const sqlite=new DatabaseSync(resolve(local,'studynaija-test.sqlite'));
sqlite.exec('CREATE TABLE IF NOT EXISTS _local_migrations(name TEXT PRIMARY KEY)');
for(const file of readdirSync(resolve(root,'drizzle')).filter(x=>/^\d{4}.*\.sql$/.test(x)).sort()){
  if(sqlite.prepare('SELECT 1 FROM _local_migrations WHERE name=?').get(file))continue;
  sqlite.exec(readFileSync(resolve(root,'drizzle',file),'utf8'));
  sqlite.prepare('INSERT INTO _local_migrations(name) VALUES(?)').run(file);
}
const DB={prepare(sql){const statement=sqlite.prepare(sql);return {bind(...params){return {
  first:async()=>statement.get(...params)||null,
  all:async()=>({results:statement.all(...params)}),
  run:async()=>({meta:{changes:statement.run(...params).changes}})
}}}}};
const host='127.0.0.1',port=Number(process.env.PORT||3000);
const ownerEmail='owner@study.test';
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,`http://${host}:${port}`);
  const cookies=req.headers.cookie||'';
  const role=/\bstudynaija_dev_role=(owner|student|teacher)\b/.exec(cookies)?.[1]||'owner';
  if(url.pathname==='/__dev/role'){
    const choice=url.searchParams.get('role');
    if(!['owner','student','teacher'].includes(choice)){res.writeHead(400);res.end('Choose owner, student or teacher');return}
    res.writeHead(302,{'Location':choice==='owner'?'/admin':'/','Set-Cookie':`studynaija_dev_role=${choice}; Path=/; HttpOnly; SameSite=Lax`});res.end();return;
  }
  if(url.pathname==='/signin-with-chatgpt'){
    res.writeHead(302,{Location:url.searchParams.get('return_to')||'/'});res.end();return;
  }
  if(url.pathname==='/signout-with-chatgpt'){
    res.writeHead(302,{Location:'/', 'Set-Cookie':'studynaija_dev_role=student; Path=/; HttpOnly; SameSite=Lax'});res.end();return;
  }
  try{
    const headers=new Headers();
    for(const [name,value] of Object.entries(req.headers))if(typeof value==='string'&&!name.startsWith('oai-authenticated-'))headers.set(name,value);
    headers.set('oai-authenticated-user-id','local-test-'+role);
    headers.set('oai-authenticated-user-email',role==='owner'?ownerEmail:`${role}@study.test`);
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const request=new Request(url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
    const response=await worker.fetch(request,{DB,OWNER_EMAIL:ownerEmail});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch(err){console.error('Local preview error:',err);res.writeHead(500);res.end('Local preview error')}
});
server.listen(port,host,()=>{
  console.log(`StudyNaija local preview: http://${host}:${port}`);
  console.log(`Owner panel: http://${host}:${port}/admin`);
  console.log('Switch test role: /__dev/role?role=student or /__dev/role?role=owner');
  console.log('Test accounts are simulated locally. This server is not for production.');
});
