// Standalone local authentication prototype; does not use Sites identity or live data.
// NOT approved for public internet deployment (email verification/recovery is pending).
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import worker,{ownerPagePath} from '../dist/server/index.js';
import {accountPage} from './account-pages.mjs';
import {createPasswordReset,resetEmailAvailable} from './password-reset.mjs';
import {createSupport} from './support.mjs';
import {helpTokenValid,findHelpInvite,helpAction,helpReports,privateHelpPage} from './private-help.mjs';
import {teacherInvites,sendTeacherVerification,teacherJoinPage} from './teacher-invites.mjs';
import {initializeAccounts,normalizeEmail,passwordHash,passwordMatches,newToken,sessionHash} from './auth-core.mjs';

const root=resolve(import.meta.dirname,'..'),local=resolve(root,'.local');
if (!process.env.STUDYNAIJA_DB) mkdirSync(local,{recursive:true});
const db=new DatabaseSync(process.env.STUDYNAIJA_DB || resolve(local,'studynaija-standalone.sqlite'));
initializeAccounts(db);
db.exec('CREATE TABLE IF NOT EXISTS _standalone_migrations(name TEXT PRIMARY KEY)');
for(const file of readdirSync(resolve(root,'drizzle')).filter(x=>/^\d{4}.*\.sql$/.test(x)).sort()){
  if(db.prepare('SELECT 1 FROM _standalone_migrations WHERE name=?').get(file))continue;
  db.exec(readFileSync(resolve(root,'drizzle',file),'utf8'));
  db.prepare('INSERT INTO _standalone_migrations(name) VALUES(?)').run(file);
}
// Assign existing classes using the same registration fields as new ones.
const unscopedClasses=db.prepare(`SELECT c.id,u.school_name,u.city,u.state FROM live_classes c
  JOIN standalone_users u ON u.id=c.teacher_id WHERE c.school_key IS NULL`).all();
const setClassSchool=db.prepare('UPDATE live_classes SET school_key=? WHERE id=? AND school_key IS NULL');
for(const room of unscopedClasses){
  const school=localSchoolKey(room);
  if(school)setClassSchool.run(school,room.id);
}
const DB={prepare(sql){const st=db.prepare(sql);return{bind(...params){return{
  first:async()=>st.get(...params)||null,
  all:async()=>({results:st.all(...params)}),
  run:async()=>({meta:{changes:st.run(...params).changes}})
}}}}};
const preview=process.env.RENDER==='true';
const previewPassword=process.env.STUDYNAIJA_PREVIEW_PASSWORD||'';
const previewUrl=preview?new URL(process.env.RENDER_EXTERNAL_URL||'https://studynaija.onrender.com'):null;
if(preview&&(previewPassword.length<20||previewUrl.protocol!=='https:')){
  throw Error('Render preview requires a password of at least 20 characters and an HTTPS external URL.');
}
const previewAuth=preview?Buffer.from(sessionHash('Basic '+Buffer.from('preview:'+previewPassword).toString('base64')),'hex'):null;
const host=preview?'0.0.0.0':'127.0.0.1',port=Number(process.env.PORT||3001);
const limits=process.env.STUDYNAIJA_PRACTICE_LIMITS!=='0';
const countdown=process.env.STUDYNAIJA_JAMB_DATE??'2027-03-15';
const validCountdown=date=>typeof date==='string'&&(date===''||(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date));
if(!validCountdown(countdown)){
  throw Error('Set STUDYNAIJA_JAMB_DATE to a valid YYYY-MM-DD date.');
}
const jambCountdownDate=()=>db.prepare('SELECT jamb_date FROM owner_exam_settings WHERE id=1').get()?.jamb_date??countdown;
const passwordReset=createPasswordReset(db);
function recoveryPage(path,title,message=''){
  return shell(title,`<h1>${title}</h1>${message?`<p role="status">${escape(message)}</p>`:''}
    <form method="post" action="${path}">
      <label>Account email<input name="email" type="email" maxlength="254" autocomplete="email" required></label>
      <button name="action" value="request">Email a reset code</button>
    </form>
    <h2>Reset your password</h2>
    <form method="post" action="${path}">
      <label>Reset code<input name="code" maxlength="64" autocomplete="one-time-code" required></label>
      <label>New password<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label>
      <label>Confirm new password<input name="confirm" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label>
      <button name="action" value="reset">Reset password</button>
    </form><p><a href="/login">Back to login</a></p>`);
}
const failureTimes=new Map();
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const theme=readFileSync(resolve(root,'dist','studynaija.css'),'utf8')+'\n'+readFileSync(resolve(root,'dist','v5-theme.css'),'utf8');
const v5Theme=readFileSync(resolve(root,'dist','v5-theme.js'),'utf8');
const shell=(title,body,layout='')=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · StudyNaija</title><style>*{box-sizing:border-box}body{margin:0;background:#f1f8f4;font:16px/1.5 system-ui;color:#14352d}.wrap{max-width:600px;margin:60px auto;padding:25px}.box{background:#fff;border-radius:22px;padding:30px;box-shadow:0 20px 45px #173e3020}h1{font-size:29px;margin:0 0 10px}p{color:#52675f}label{display:block;margin:13px 0 5px;font-weight:600}input,select{font:inherit;width:100%;padding:12px;border:1px solid #bdcec6;border-radius:9px}button,.btn{display:inline-block;border:0;border-radius:10px;padding:12px 20px;background:#087456;color:white;font:600 16px system-ui;cursor:pointer;text-decoration:none;margin-top:17px}a{color:#087456}.hint{font-size:13px;color:#678}.error{color:#aa2d29}</style><style>${theme}${layout==='account-login'||layout==='account-signup'?'@view-transition { navigation:auto; }':''}</style><script>${v5Theme}</script></head><body class="auth-page ${layout}"><div class="wrap"><a class="brand auth-brand" href="/">Study<span>Naija.</span></a><main class="box">${body}</main></div></body></html>`;
const classes=['SS1','SS2','SS3','JAMB candidate','WAEC candidate','NECO candidate'];
const examTypes=['JAMB','WAEC','NECO'];
const subjectNames=['English','Mathematics','Government','Economics','Commerce','Literature in English','Islamic Studies','Christian Religious Studies','Biology','Chemistry','Physics','Geography','History','Financial Accounting','Civic Education','Agricultural Science','Further Mathematics'];
const staffDomains=new Set((process.env.STUDYNAIJA_STAFF_EMAIL_DOMAINS||'').split(',').map(domain=>domain.trim().toLowerCase()).filter(Boolean));
const loginDesigns=new Set(['classic','split','blue']);
const readLoginAppearance=()=>db.prepare('SELECT design,welcome FROM login_appearance WHERE id=1').get()||{design:'split',welcome:''};
const renderAccount=(signup,options={})=>accountPage({signup,classes,examTypes,subjectNames,shell,escape,appearance:readLoginAppearance(),...options});
const respond=(res,status,body,headers={})=>{res.writeHead(status,{'cache-control':'no-store','content-type':'text/html; charset=utf-8',...headers});res.end(body)};
const json=(res,status,data,headers={})=>respond(res,status,JSON.stringify(data),{'content-type':'application/json',...headers});
const handleSupport=createSupport({db,shell,escape,respond,json});
const installAssets=new Map([
  ['/manifest.webmanifest','application/manifest+json; charset=utf-8'],
  ['/icons/studynaija-192.png','image/png'],
  ['/icons/studynaija-512.png','image/png']
].map(([path,type])=>[path,{type,body:readFileSync(resolve(root,'dist',path.slice(1)))}]));
const installHead='<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icons/studynaija-192.png">';
const cookie=(token,maxAge)=>`studynaija_sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${preview?'; Secure':''}`;
function userFor(req){
  const token=/\bstudynaija_sid=([a-f0-9]{64})\b/.exec(req.headers.cookie||'')?.[1];if(!token)return null;
  const row=db.prepare('SELECT u.* FROM standalone_sessions s JOIN standalone_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').get(sessionHash(token),Date.now());
  return row||null;
}
function newSession(res,user){
  const token=newToken();db.prepare('INSERT INTO standalone_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(sessionHash(token),user.id,Date.now()+7*86400000);
  return cookie(token,7*86400);
}
function localSchoolKey(user){
  const fields=[user.school_name,user.city,user.state];
  if(fields.some(value=>typeof value!=='string'||!value.trim()))return null;
  return JSON.stringify(fields.map(value=>value.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()));
}
function registrationSchool(b){
  const school=typeof b?.school==='string'?b.school.trim():'';
  const city=typeof b?.city==='string'?b.city.trim():'';
  const state=typeof b?.state==='string'?b.state.trim():'';
  if(!school||school.length>120||!city||city.length>80||!state||state.length>80)
    throw Error('Enter a valid school name, city and state.');
  return {school,city,state};
}
function validateRegistration(b){
  const fullName=typeof b?.fullName==='string'?b.fullName.trim():'',email=normalizeEmail(b?.email);
  if(!fullName||fullName.length>80||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||
    typeof b.password!=='string'||b.password.length<12||b.password.length>128)
    throw Error('Enter a valid name, email and password.');
  const location=['school','city','state'].some(key=>b[key]!==undefined)?registrationSchool(b):{school:null,city:null,state:null};
  const level=b.class===undefined?'Not set':b.class;
  const exams=b.examTypes===undefined?[]:b.examTypes,subjects=b.subjects===undefined?[]:b.subjects;
  if((level!=='Not set'&&!classes.includes(level))||!Array.isArray(exams)||exams.some(exam=>!examTypes.includes(exam))||
    !Array.isArray(subjects)||subjects.length>9||new Set(subjects).size!==subjects.length||subjects.some(subject=>!subjectNames.includes(subject)))
    throw Error('Choose valid examinations and subjects.');
  return {fullName,email,...location,level,exams,subjects};
}
createServer(async(req,res)=>{
  const originUrl=previewUrl?.origin??`http://${host}:${req.socket.localPort}`;
  const url=new URL(req.url,originUrl),method=req.method;
  if(preview&&url.pathname==='/healthz'&&['GET','HEAD'].includes(method)){
    return respond(res,200,'OK',{'content-type':'text/plain'});
  }
  if(preview&&!timingSafeEqual(previewAuth,Buffer.from(sessionHash(req.headers.authorization||''),'hex'))){
    return respond(res,401,'Preview sign-in required.',{'www-authenticate':'Basic realm="StudyNaija preview", charset="UTF-8"'});
  }
  const asset=installAssets.get(url.pathname);
  if(asset&&['GET','HEAD'].includes(method)){
    return respond(res,200,method==='HEAD'?undefined:asset.body,{'content-type':asset.type,'content-length':asset.body.length});
  }
  const user=userFor(req);
  if(url.pathname==='/api/admin/question-spreadsheet'&&method==='POST'){
    if(user?.role!=='owner')return json(res,user?403:401,{error:'Owner access required.'});
    if(req.headers.origin&&req.headers.origin!==originUrl)return json(res,403,{error:'Invalid request origin.'});
    const chunks=[];let size=0;
    for await(const chunk of req){
      size+=chunk.length;
      if(size>2000000)return json(res,413,{error:'Choose an Excel file under 2 MB.'});
      chunks.push(chunk);
    }
    try{
      const {readSheet}=await import('read-excel-file/node');
      const rows=await readSheet(Buffer.concat(chunks),1);
      if(rows.length>501||rows.some(row=>row.length>7))return json(res,400,{error:'Use up to 500 questions and seven columns on the first sheet.'});
      const csv=rows.map(row=>Array.from({length:7},(_,index)=>'"'+String(row[index]??'').replaceAll('"','""')+'"').join(',')).join('\n');
      if(csv.length>2000000)return json(res,400,{error:'The worksheet contains too much text.'});
      return json(res,200,{csv});
    }catch{
      return json(res,400,{error:'Could not read the first worksheet. Save the file as .xlsx and try again.'});
    }
  }
  if(['/support','/api/admin/support'].includes(url.pathname))return handleSupport(req,res,url,user,originUrl);
  if(['/forgot-password','/owner-recovery'].includes(url.pathname)){
    const owner=url.pathname==='/owner-recovery';
    const title=owner?'Owner account recovery':'Forgot password';
    const show=(status,message)=>respond(res,status,recoveryPage(url.pathname,title,message),{'referrer-policy':'no-referrer'});
    if(method==='GET')return show(200);
    if(method!=='POST')return show(405,'Method unavailable.');
    if(req.headers.origin&&req.headers.origin!==originUrl)return show(403,'Invalid request origin.');
    let raw='';
    for await(const chunk of req){
      raw+=chunk;
      if(raw.length>4096)return show(413,'The request is too large.');
    }
    const fields=new URLSearchParams(raw);
    if(fields.get('action')==='request'){
      if(!resetEmailAvailable())return show(503,'Reset email is unavailable on this server.');
      void passwordReset.request(fields.get('email'),owner).catch(()=>console.error('Could not process a password reset request.'));
      return show(200,'If the account is eligible, a reset code will arrive by email.');
    }
    if(fields.get('action')!=='reset')return show(400,'Invalid request.');
    const password=fields.get('password');
    if(!password||password.length<12||password.length>128||password!==fields.get('confirm'))return show(400,'Enter matching passwords of 12 to 128 characters.');
    if(!passwordReset.reset(fields.get('code')?.trim(),password,owner))return show(400,'This code is invalid or has expired.');
    return respond(res,200,shell('Password updated','<h1>Password updated</h1><p>Previous sessions have been signed out.</p><a class="btn" href="/login">Log in</a>'),{'set-cookie':cookie('',0)});
  }
  if(url.pathname==='/api/admin/exam-settings'){
    if(user?.role!=='owner')return json(res,user?403:401,{error:'Owner access required.'});
    if(method==='GET')return json(res,200,{jambDate:jambCountdownDate()});
    if(method!=='PUT')return json(res,405,{error:'Method unavailable.'});
    if(req.headers.origin&&req.headers.origin!==originUrl)return json(res,403,{error:'Invalid request origin.'});
    let raw='';
    for await(const chunk of req){
      raw+=chunk;
      if(raw.length>1000)return json(res,413,{error:'Settings are too large.'});
    }
    let payload;
    try{payload=JSON.parse(raw)}catch{return json(res,400,{error:'Invalid settings.'})}
    if(!validCountdown(payload?.jambDate))return json(res,400,{error:'Choose a valid UTME start date.'});
    db.prepare('INSERT INTO owner_exam_settings(id,jamb_date) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET jamb_date=excluded.jamb_date').run(payload.jambDate);
    return json(res,200,{jambDate:jambCountdownDate()});
  }
  if(url.pathname==='/api/admin/login-appearance'||url.pathname==='/admin/login-preview'){
    if(user?.role!=='owner')return json(res,user?403:401,{error:'Owner access required.'});
    const valid=(design,welcome)=>loginDesigns.has(design)&&typeof welcome==='string'&&welcome.length<=100;
    if(method==='GET'&&url.pathname==='/admin/login-preview'){
      const design=url.searchParams.get('design'), welcome=url.searchParams.get('welcome')||'';
      if(!valid(design,welcome))return json(res,400,{error:'Invalid appearance.'});
      return respond(res,200,renderAccount(url.searchParams.get('page')==='signup',{appearance:{design,welcome},preview:true}));
    }
    if(method==='GET')return json(res,200,readLoginAppearance());
    if(method!=='PUT'||url.pathname!=='/api/admin/login-appearance')return json(res,405,{error:'Method unavailable.'});
    if(req.headers.origin&&req.headers.origin!==originUrl)return json(res,403,{error:'Invalid request origin.'});
    let raw='';
    for await(const chunk of req){
      raw+=chunk;
      if(raw.length>4000)return json(res,413,{error:'Appearance is too large.'});
    }
    let payload;
    try{payload=JSON.parse(raw)}catch{return json(res,400,{error:'Invalid appearance.'})}
    if(!valid(payload?.design,payload?.welcome))return json(res,400,{error:'Choose a design and enter up to 100 characters.'});
    const {design,welcome}=payload;
    db.prepare('INSERT INTO login_appearance(id,design,welcome) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET design=excluded.design,welcome=excluded.welcome').run(design,welcome.trim());
    return json(res,200,readLoginAppearance());
  }
  const adminPath=ownerPagePath(url.pathname);
  const helpInvite=url.searchParams.get('helpInvite');
  if(method==='GET'&&url.pathname==='/help'){
    const token=url.searchParams.get('token');
    if(token!==null&&!helpTokenValid(token))return respond(res,400,shell('Private help','<h1>Invalid question link</h1>','help-page'));
    const rawQuestion=url.searchParams.get('question');
    const questionId=rawQuestion===null?null:Number(rawQuestion);
    if(rawQuestion!==null&&(!/^\d+$/.test(rawQuestion)||!Number.isSafeInteger(questionId)||questionId<1))
      return respond(res,400,shell('Private help','<h1>Invalid question</h1>','help-page'));
    const result=privateHelpPage({db,user,token,questionId,inbox:url.searchParams.get('inbox')==='1',shell:(title,body)=>shell(title,body,'help-page'),escape});
    return respond(res,result.status,result.html||'',result.status===302?{location:'/login'}:{'referrer-policy':'no-referrer'});
  }
  if(method==='GET'&&helpTokenValid(helpInvite)&&['/register','/login'].includes(url.pathname)){
    if(user)return respond(res,302,'',{location:'/help?token='+helpInvite});
    return respond(res,200,renderAccount(url.pathname==='/register',{helpInvite}),{'referrer-policy':'no-referrer'});
  }
  const teacherInvite=[url.searchParams.get('invite'),url.searchParams.get('teacherInvite')].find(value=>value&&/^[a-f0-9]{48}$/.test(value));
  if(method==='GET'&&url.pathname==='/teacher-join'){
    if(!teacherInvite)return respond(res,400,shell('Teacher invitation','<h1>Invalid invitation link</h1>'));
    const issued=db.prepare("SELECT email FROM teacher_invitations WHERE token_hash=? AND accepted_at IS NULL AND revoked_at IS NULL AND datetime(expires_at)>datetime('now')").get(sessionHash(teacherInvite));
    const direct=db.prepare('SELECT 1 FROM student_teacher_links WHERE token_hash=? AND used_at IS NULL AND expires_at>?').get(sessionHash(teacherInvite),Date.now());
    if(!issued&&!direct)return respond(res,404,shell('Teacher invitation','<h1>Invitation unavailable</h1><p>Ask for a new invitation link.</p>'),{'referrer-policy':'no-referrer'});
    if(issued&&user&&user.email!==issued.email)return respond(res,403,shell('Teacher invitation','<h1>Different email required</h1><p>Sign out and use the account with the email address that was invited.</p>'),{'referrer-policy':'no-referrer'});
    return respond(res,200,teacherJoinPage({token:teacherInvite,user,shell,ownerIssued:Boolean(issued)}),{'referrer-policy':'no-referrer'});
  }
  if(method==='GET'&&teacherInvite&&['/register','/login'].includes(url.pathname)){
    if(user)return respond(res,302,'',{'location':'/teacher-join?invite='+teacherInvite});
    return respond(res,200,renderAccount(url.pathname==='/register',{teacherInvite}),{'referrer-policy':'no-referrer'});
  }
  if(method==='GET'&&url.pathname==='/register')return respond(res,200,user?'<meta http-equiv="refresh" content="0;url=/">':renderAccount(true).replace('</head>',installHead+'</head>'));
  if(method==='GET'&&url.pathname==='/login')return respond(res,200,user?'<meta http-equiv="refresh" content="0;url=/">':renderAccount(false).replace('</head>',installHead+'</head>'));
  if(method==='GET'&&url.pathname==='/api/admin/help-reports'){
    if(user?.role!=='owner')return json(res,user?403:401,{error:'Owner access required.'});
    return json(res,200,{reports:helpReports(db)});
  }
  if(url.pathname==='/api/jamb/guide'&&['GET','PUT','DELETE'].includes(method)){
    if(!user)return json(res,401,{error:'Sign in to use the JAMB guide.'});
    if(method==='GET'&&['student','owner'].includes(user.role)){
      const guide=db.prepare('SELECT title,video_id AS videoId,checklist FROM jamb_candidate_guide WHERE id=1').get();
      return json(res,200,{guide:guide||null});
    }
    if(user.role!=='owner')return json(res,403,{error:'Owner access required.'});
    if(req.headers.origin&&req.headers.origin!==originUrl)return json(res,403,{error:'Invalid request origin.'});
    if(method==='DELETE'){
      db.prepare('DELETE FROM jamb_candidate_guide WHERE id=1').run();
      return json(res,200,{guide:null});
    }
    const chunks=[];let size=0;
    for await(const chunk of req){
      size+=chunk.length;
      if(size>16384)return json(res,413,{error:'The guide is too large.'});
      chunks.push(chunk);
    }
    let body;
    try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{return json(res,400,{error:'Invalid guide data.'})}
    const title=typeof body?.title==='string'?body.title.trim():'';
    const checklist=typeof body?.checklist==='string'?body.checklist.trim():'';
    const videoId=typeof body?.videoUrl==='string'
      ? /^https:\/\/(?:youtu\.be\/|(?:www\.)?youtube\.com\/watch\?v=)([\w-]{11})(?:[?&][^\s]*)?$/.exec(body.videoUrl.trim())?.[1]
      : null;
    if(!title||title.length>100||!videoId||checklist.length>3000){
      return json(res,400,{error:'Enter a title, a YouTube watch or share link, and up to 3,000 characters of checklist text.'});
    }
    db.prepare(`INSERT INTO jamb_candidate_guide(id,title,video_id,checklist) VALUES(1,?,?,?)
      ON CONFLICT(id) DO UPDATE SET title=excluded.title,video_id=excluded.video_id,checklist=excluded.checklist`)
      .run(title,videoId,checklist);
    return json(res,200,{guide:{title,videoId,checklist}});
  }
  if(method==='GET'&&url.pathname==='/auth/me')return json(res,200,{authenticated:Boolean(user),user:user?{name:user.full_name,role:user.role,email:user.email}:null});
  if(url.pathname==='/api/profile-settings'&&['GET','PUT'].includes(method)){
    if(!user||user.role!=='student')return json(res,user?403:401,{error:'Sign in with a student account.'});
    if(method==='GET')return json(res,200,{
      school:{name:user.school_name,city:user.city,state:user.state},
      exams:JSON.parse(user.exam_types||'[]')
    });
    if(req.headers.origin&&req.headers.origin!==originUrl)return json(res,403,{error:'Invalid request origin.'});
    const chunks=[];let size=0;
    for await(const chunk of req){
      size+=chunk.length;
      if(size>10000)return json(res,413,{error:'Profile update is too large.'});
      chunks.push(chunk);
    }
    let body;
    try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{return json(res,400,{error:'Invalid profile update.'})}
    if(body?.section==='school'){
      let school;
      try{school=registrationSchool(body)}catch(error){return json(res,400,{error:error.message})}
      const changed=db.prepare(`UPDATE standalone_users SET school_name=?,city=?,state=?
        WHERE id=? AND (trim(coalesce(school_name,''))='' OR trim(coalesce(city,''))='' OR trim(coalesce(state,''))='')`)
        .run(school.school,school.city,school.state,user.id);
      return changed.changes?json(res,200,{ok:true}):json(res,409,{error:'Your school details are already set.'});
    }
    let values, updateProfile, updateAccount;
    if(body?.section==='personal'){
      const name=typeof body.name==='string'?body.name.trim():'';
      if(!name||name.length>80||!classes.includes(body.class))return json(res,400,{error:'Enter a name and select a valid class.'});
      values=[name,body.class];
      updateProfile='UPDATE student_profiles SET full_name=?,class_level=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?';
      updateAccount='UPDATE standalone_users SET full_name=?,class_level=? WHERE id=?';
    }else if(body?.section==='study'){
      const valid=(items,choices,max)=>Array.isArray(items)&&items.length>0&&items.length<=max
        &&new Set(items).size===items.length&&items.every(item=>choices.includes(item));
      if(!valid(body.subjects,subjectNames,9)||!valid(body.exams,examTypes,3))
        return json(res,400,{error:'Choose at least one exam and between one and nine subjects.'});
      values=[JSON.stringify(body.subjects)];
      updateProfile='UPDATE student_profiles SET subjects_json=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?';
      updateAccount='UPDATE standalone_users SET subjects=?,exam_types=? WHERE id=?';
    }else return json(res,400,{error:'Select a profile section.'});
    try{
      db.exec('BEGIN IMMEDIATE');
      try{
        const changed=db.prepare(updateProfile).run(...values,user.id);
        if(!changed.changes){
          db.exec('ROLLBACK');
          return json(res,404,{error:'Student profile unavailable.'});
        }
        const accountValues=body.section==='study'?[...values,JSON.stringify(body.exams)]:values;
        db.prepare(updateAccount).run(...accountValues,user.id);
        db.exec('COMMIT');
      }catch(error){db.exec('ROLLBACK');throw error}
    }catch{return json(res,500,{error:'Could not update your profile. Try again.'})}
    return json(res,200,{ok:true});
  }
  if(method==='POST'&&url.pathname.startsWith('/auth/')){
    const origin=req.headers.origin;if(origin&&origin!==originUrl)return json(res,403,{error:'Invalid request origin'});
    const chunks=[];for await(const chunk of req){chunks.push(chunk);if(Buffer.concat(chunks).length>20000)return json(res,413,{error:'Request too large'})}
    let body={};try{body=JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{return json(res,400,{error:'Invalid JSON'})}
    if(['/auth/teacher-invite/create','/auth/teacher-invite/send','/auth/teacher-invite/verify'].includes(url.pathname)){
      const handle=teacherInvites({db,schoolFor:localSchoolKey,json:(status,result)=>json(res,status,result),
        sendCode:sendTeacherVerification,canDeliver:()=>Boolean(process.env.STUDYNAIJA_EMAIL_KEY&&process.env.STUDYNAIJA_EMAIL_FROM),
        domainAllowed:email=>staffDomains.has(email.split('@').at(-1).toLowerCase())});
      try{return await handle(url.pathname,user,body)}
      catch{return json(res,500,{error:'Could not process the invitation. Try again.'})}
    }
    if(['/auth/help/create','/auth/help/close','/auth/help/report','/auth/help/review-report','/auth/help/send','/auth/help/verify','/auth/help/reply'].includes(url.pathname)){
      try{return await helpAction({db,user,path:url.pathname,body,json:(status,result)=>json(res,status,result)})}
      catch{return json(res,500,{error:'Could not complete your request. Try again.'})}
    }
    if(url.pathname==='/auth/register'&&body?.helpInvite){
      if(user)return json(res,409,{error:'Log out before creating another account.'});
      const invite=findHelpInvite(db,body.helpInvite), email=normalizeEmail(body.email);
      const name=typeof body.fullName==='string'?body.fullName.trim():'';
      if(!invite||invite.closed_at||invite.expires_at<=Date.now()||invite.email!==email)
        return json(res,403,{error:'Use the email address that the student invited.'});
      if(!name||name.length>80||typeof body.password!=='string'||body.password.length<12||body.password.length>128)
        return json(res,400,{error:'Enter your name and a password of 12 to 128 characters.'});
      try{
        const account={id:randomUUID()};
        db.prepare("INSERT INTO standalone_users(id,email,password_hash,role,full_name) VALUES(?,?,?,'teacher',?)")
          .run(account.id,email,passwordHash(body.password),name);
        return json(res,201,{ok:true,role:'teacher'},{'set-cookie':newSession(res,account)});
      }catch(error){
        return json(res,/UNIQUE/.test(error.message)?409:500,{error:/UNIQUE/.test(error.message)?'This email is already registered. Log in instead.':'Could not create your helper account.'});
      }
    }
    if(url.pathname==='/auth/register'){
      if(user)return json(res,409,{error:'Log out before creating another account'});
      try{
        const b=validateRegistration(body);
        const id=randomUUID();
        db.prepare('INSERT INTO standalone_users(id,email,password_hash,role,full_name,school_name,class_level,city,state,exam_types,subjects) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,b.email,passwordHash(body.password),'student',b.fullName,b.school,b.level,b.city,b.state,JSON.stringify(b.exams),JSON.stringify(b.subjects));
        db.prepare('INSERT INTO student_profiles(user_id,full_name,class_level,subjects_json) VALUES(?,?,?,?)').run(id,b.fullName,b.level,JSON.stringify(b.subjects));
        return json(res,201,{ok:true,role:'student'},{'set-cookie':newSession(res,{id})});
      }catch(err){const duplicate=/UNIQUE constraint failed: standalone_users\.email/.test(err.message||'');return json(res,duplicate?409:400,{error:duplicate?'This email is already registered.':err.message})}
    }
    if(url.pathname==='/auth/login'){
      const email=normalizeEmail(body.email),now=Date.now();const recent=(failureTimes.get(email)||[]).filter(t=>now-t<15*60000);
      if(recent.length>=8)return json(res,429,{error:'Too many attempts. Try again later.'});
      const account=db.prepare('SELECT * FROM standalone_users WHERE email=?').get(email);
      if(!account||typeof body.password!=='string'||!passwordMatches(body.password,account.password_hash)){
        recent.push(now);failureTimes.set(email,recent);
        return json(res,401,{error:'Invalid email or password',showRecovery:recent.length>=2});
      }
      failureTimes.delete(email);return json(res,200,{ok:true,role:account.role},{'set-cookie':newSession(res,account)});
    }
    if(url.pathname==='/auth/owner-password'){
      if(!user)return json(res,401,{error:'Log in with your owner account.'});
      if(user.role!=='owner')return json(res,403,{error:'Owner access required.'});
      const {currentPassword,newPassword}=body??{};
      if(typeof currentPassword!=='string'||!currentPassword||currentPassword.length>128||
        typeof newPassword!=='string'||newPassword.length<12||newPassword.length>128||
        currentPassword===newPassword){
        return json(res,400,{error:'Choose a different password with 12 to 128 characters.'});
      }
      const key='owner-password:'+user.id, now=Date.now();
      const failures=(failureTimes.get(key)||[]).filter(time=>now-time<15*60000);
      if(failures.length>=8)return json(res,429,{error:'Too many attempts. Try again later.'});
      if(!passwordMatches(currentPassword,user.password_hash)){
        failureTimes.set(key,[...failures,now]);
        return json(res,400,{error:'The current password is incorrect.'});
      }
      try{
        const hash=passwordHash(newPassword);
        db.exec('BEGIN IMMEDIATE');
        try{
          const changed=db.prepare('UPDATE standalone_users SET password_hash=? WHERE id=? AND password_hash=?')
            .run(hash,user.id,user.password_hash);
          if(!changed.changes){
            db.exec('ROLLBACK');
            return json(res,409,{error:'The password changed in another session. Log in again.'});
          }
          db.prepare('DELETE FROM standalone_sessions WHERE user_id=?').run(user.id);
          db.exec('COMMIT');
        }catch(error){
          db.exec('ROLLBACK');
          throw error;
        }
      }catch{
        return json(res,500,{error:'Could not change the password. Try again.'});
      }
      failureTimes.delete(key);
      return json(res,200,{ok:true},{'set-cookie':cookie('',0)});
    }
    if(url.pathname==='/auth/logout'){
      const token=/\bstudynaija_sid=([a-f0-9]{64})\b/.exec(req.headers.cookie||'')?.[1];
      if(token)db.prepare('DELETE FROM standalone_sessions WHERE token_hash=?').run(sessionHash(token));
      return json(res,200,{ok:true},{'set-cookie':cookie('',0)});
    }
  }
  if(!user){
    if(url.pathname.startsWith('/api/'))return json(res,401,{error:'Register or log in before using StudyNaija.'});
    return respond(res,302,'',{'location':adminPath?'/login':'/register'});
  }
  if(user.role==='teacher'){
    if(url.pathname.startsWith('/api/'))return json(res,403,{error:'This helper account only has access to its invited questions.'});
    return respond(res,302,'',{location:'/help'});
  }
  if(user.role==='owner'&&['/','/index.html'].includes(url.pathname))return respond(res,302,'',{location:'/admin'});
  if(user.role!=='owner'&&adminPath)return respond(res,403,shell('Access denied','<h1>Owner only</h1><p>This dashboard is restricted to the StudyNaija owner.</p><a href="/">Back to learning</a>'));
  try{
    const chunks=[];for await(const part of req)chunks.push(part);
    const headers=new Headers();for(const [key,value] of Object.entries(req.headers))if(typeof value==='string'&&!key.startsWith('oai-authenticated-'))headers.set(key,value);
    headers.set('oai-authenticated-user-id',user.id);
    headers.set('oai-authenticated-user-email',user.email);
    const response=await worker.fetch(new Request(url,{method,headers,body:['GET','HEAD'].includes(method)?undefined:Buffer.concat(chunks)}),{DB,LOCAL_ACCOUNTS:true,PRACTICE_LIMITS:limits,JAMB_COUNTDOWN_DATE:url.pathname==='/api/study-pass'?jambCountdownDate():null,SCHOOL_KEY:localSchoolKey(user),PROFILE_OPTIONS:{classes,subjectNames},LOCAL_OWNER_ID:user.role==='owner'?user.id:null});
    let payload=Buffer.from(await response.arrayBuffer());let responseHeaders=Object.fromEntries(response.headers);
    if(responseHeaders['content-type']?.includes('text/html')){
      let html=payload.toString().replace('</head>', () => `<script>window.STUDYNAIJA_LOCAL=true;window.STUDYNAIJA_PROFILE_OPTIONS=${JSON.stringify({classes,subjectNames,examTypes})};window.STUDYNAIJA_ACCOUNT_ID=${JSON.stringify(user.id).replaceAll('<','\\u003c')};</script></head>`);
      html=html.replaceAll('/signin-with-chatgpt?return_to=%2F','/login');
      if(url.pathname==='/'||url.pathname==='/index.html'){
        html=html.replace('</head>',installHead+'</head>');
      }
      payload=Buffer.from(html);
    }
    respond(res,response.status,payload,responseHeaders);
  }catch(err){console.error(err);json(res,500,{error:'Local server error'})}
}).listen(port,host,function(){
  console.log(`Standalone StudyNaija: http://${host}:${this.address().port}`);
  console.log('Create a student account at /register; owner panel at /admin');
  console.log(preview?'Password-protected Render preview. Use test accounts only.':'Local testing only; do not expose to the internet.');
});
