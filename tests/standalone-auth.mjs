import {teacherInvites} from '../scripts/teacher-invites.mjs';
import {runInNewContext} from 'node:vm';
import {spawn} from 'node:child_process';
import {strict as assert} from 'node:assert';
import {randomUUID} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {initializeAccounts,passwordHash,sessionHash} from '../scripts/auth-core.mjs';

const scratch=mkdtempSync(join(tmpdir(),'studynaija-test-'));
const database=join(scratch,'accounts.sqlite');
const limitCheck=process.argv.includes('--practice-limits');
const ownerEmail='owner@example.test',ownerPassword='local-test-owner-password';
const db=new DatabaseSync(database);
initializeAccounts(db);
db.prepare('INSERT INTO standalone_users(id,email,password_hash,role,full_name) VALUES(?,?,?,?,?)')
  .run('test-owner',ownerEmail,passwordHash(ownerPassword),'owner','Test Owner');
db.close();
const server=spawn(process.execPath,['scripts/standalone-server.mjs'],{
  cwd:new URL('../',import.meta.url),
  env:{...process.env,PORT:'0',STUDYNAIJA_DB:database,STUDYNAIJA_JAMB_DATE:'2027-03-15',STUDYNAIJA_PRACTICE_LIMITS:limitCheck?'1':'0'},
  stdio:['ignore','pipe','pipe']
});
const closed=once(server,'close');
let output='';server.stderr.on('data',d=>{output+=d.toString()});
try{
  const base=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Server did not start: '+output)),8000);
    let stdout='';
    server.stdout.on('data',d=>{
      stdout+=d.toString();
      const url=/Standalone StudyNaija: (http:\/\/127\.0\.0\.1:\d+)\r?\n/.exec(stdout)?.[1];
      if(url){clearTimeout(timeout);resolve(url)}
    });
    server.on('exit',code=>{clearTimeout(timeout);reject(Error('Server exited '+code+': '+output))});
  });
  const unauth=await fetch(base+'/',{redirect:'manual'});assert.equal(unauth.status,302);assert.equal(unauth.headers.get('location'),'/register');
  for(const path of ['/admin','/admin/']){
    const gate=await fetch(base+path,{redirect:'manual'});
    assert.equal(gate.headers.get('location'),'/login');
  }
  for(const [path, label, action] of [['/login','Log in','/auth/login'],['/register','Sign up','/auth/register']]){
    const response=await fetch(base+path);
    assert.equal(response.status,200);
    const html=await response.text();
    assert.ok(html.includes('href="'+path+'" aria-current="page">'+label));
    assert.ok(html.includes('method="post" action="'+action+'"'));
    assert.match(html,/id="password-toggle"/);
    assert.match(html,/role="alert"/);
    const code=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    assert.ok(code);
    assert.doesNotThrow(()=>new Function(code));
  }
  const ownerPaths=['/admin/students','/admin/teachers','/admin/content','/admin/subscriptions','/admin/settings'];
  for(const path of ownerPaths){
    const gate=await fetch(base+path,{redirect:'manual'});
    assert.equal(gate.status,302);
    assert.equal(gate.headers.get('location'),'/login');
  }
  const ownerLogin=await fetch(base+'/auth/login',{
    method:'POST',
    headers:{'content-type':'application/json',Origin:base},
    body:JSON.stringify({email:ownerEmail,password:ownerPassword})
  });
  assert.equal(ownerLogin.status,200);
  assert.equal((await ownerLogin.json()).role,'owner');
  const ownerCookie=ownerLogin.headers.get('set-cookie').split(';')[0];
  const appearancePath=base+'/api/admin/login-appearance';
  const publishAppearance=(design,welcome,session=ownerCookie)=>fetch(appearancePath,{
    method:'PUT',headers:{Cookie:session,Origin:base,'Content-Type':'application/json'},
    body:JSON.stringify({design,welcome})
  });
  assert.equal((await fetch(appearancePath)).status,401);
  assert.equal((await publishAppearance('unknown','')).status,400);
  for(const design of ['classic','split','blue']){
    assert.equal((await publishAppearance(design,'<New welcome>')).status,200);
    for(const page of ['/login','/register']){
      const html=await (await fetch(base+page)).text();
      assert.ok(html.includes('data-login-design="'+design+'"'));
      assert.ok(html.includes('&lt;New welcome&gt;'));
    }
  }
  const preview=await fetch(base+'/admin/login-preview?design=classic&page=signup',{headers:{Cookie:ownerCookie}});
  assert.match(await preview.text(),/id="auth-form" inert/);
  assert.equal((await publishAppearance('split','')).status,200);
  for(const path of ['/admin','/admin/']){
    const response=await fetch(base+path,{headers:{Cookie:ownerCookie}});
    assert.equal(response.status,200);
    const html=await response.text();
    const flag=html.indexOf('window.STUDYNAIJA_ADMIN_ENTRY=true');
    assert.ok(flag>=0 && flag<html.indexOf('</head>'));
    assert.match(html,/Owner administration/);
  }
  for(const path of ownerPaths){
    const response=await fetch(base+path,{headers:{Cookie:ownerCookie}});
    assert.equal(response.status,200);
    assert.ok((await response.text()).includes('window.STUDYNAIJA_ADMIN_ENTRY=true'));
  }
  assert.equal((await fetch(base+'/admin/unknown',{headers:{Cookie:ownerCookie}})).status,404);
  const status=await fetch(base+'/api/admin/status',{headers:{Cookie:ownerCookie}});
  assert.equal((await status.json()).owner,true);
  const adminHtml=await (await fetch(base+'/admin',{headers:{Cookie:ownerCookie}})).text();
  const logoutScript=adminHtml.match(/async function studyNaijaLogout\(\)\{[\s\S]*?^\}/m)?.[0];
  assert.ok(logoutScript);
  let nextPage;
  await runInNewContext(logoutScript+'\nstudyNaijaLogout()',{
    confirm:()=>true,
    alert:message=>assert.fail(message),
    window:{STUDYNAIJA_LOCAL:true,location:{assign:path=>{nextPage=path}}},
    fetch:(path,options)=>fetch(base+path,{...options,headers:{Cookie:ownerCookie,Origin:base}})
  });
  assert.equal(nextPage,'/login');
  const afterLogout=await fetch(base+'/admin',{headers:{Cookie:ownerCookie},redirect:'manual'});
  assert.equal(afterLogout.status,302);
  assert.equal(afterLogout.headers.get('location'),'/login');
  const unauthApi=await fetch(base+'/api/me');assert.equal(unauthApi.status,401);
  const email=`student-${randomUUID()}@example.com`,password='long-test-only-password-123';
  const student={fullName:'Test Student',email,password,school:'Test School',class:'SS3',city:'Zaria',state:'Kaduna',examTypes:['JAMB','WAEC'],subjects:['English','Government','Literature in English']};
  const registered=await fetch(base+'/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(student),redirect:'manual'});
  assert.equal(registered.status,201);const cookie=registered.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie);
  const authenticated=await fetch(base+'/api/me',{headers:{Cookie:cookie}});assert.equal(authenticated.status,200);
  if(limitCheck){
    const access=()=>fetch(base+'/api/study-pass',{headers:{Cookie:cookie}}).then(response=>response.json());
    const send=(path,body,method='POST')=>fetch(base+path,{
      method,headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    assert.deepEqual(await access(),{expiresAt:null,used:[],jambDate:'2027-03-15'});
    const settings='/api/admin/exam-settings';
    const saveDate=(session,jambDate)=>fetch(base+settings,{
      method:'PUT',headers:{Cookie:session,Origin:base,'Content-Type':'application/json'},body:JSON.stringify({jambDate})
    });
    const owner=await fetch(base+'/auth/login',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:ownerEmail,password:ownerPassword})
    });
    const settingsOwner=owner.headers.get('set-cookie').split(';')[0];
    assert.equal((await saveDate(cookie,'2027-04-17')).status,403);
    assert.equal((await saveDate(settingsOwner,'2027-02-30')).status,400);
    assert.equal((await saveDate(settingsOwner,'2027-04-17')).status,200);
    assert.equal((await access()).jambDate,'2027-04-17');
    assert.equal((await saveDate(settingsOwner,'')).status,200);
    assert.equal((await access()).jambDate,null);
    const year=new Date().getUTCFullYear()+1;
    assert.equal((await send('/api/jamb/combination',{year,subjects:['Use of English','Biology','Government','Commerce']},'PUT')).status,200);
    for(const mode of ['quick','full']){
      const open=()=>send('/api/jamb/mock-sessions',{mode,examYear:year,allowShort:true});
      const attempts=await Promise.all([open(),open()]);
      assert.deepEqual(attempts.map(response=>response.status).sort(),[201,429]);
      const accepted=attempts.find(response=>response.status===201);
      const {id}=await accepted.json();
      assert.equal((await send('/api/jamb/mock-sessions/submit',{id,answers:{}})).status,200);
    }
    for(const board of ['WAEC','NECO']){
      const submit=()=>send('/api/school/submit',{board,subject:'Biology',answers:Array(8).fill(0)});
      assert.equal((await submit()).status,200);
      assert.equal((await submit()).status,429);
    }
    assert.deepEqual((await access()).used.sort(),['JAMB','NECO','WAEC','full']);
    const passDb=new DatabaseSync(database);
    const studentId=passDb.prepare('SELECT id FROM standalone_users WHERE email=?').get(email).id;
    passDb.prepare('INSERT INTO local_test_passes(student_id,issued_at,expires_at) VALUES(?,?,?)').run(studentId,Date.now(),Date.now()+86400000);
    assert.ok((await access()).expiresAt>Date.now());
    const start=await send('/api/jamb/mock-sessions',{mode:'full',examYear:year,allowShort:true});
    assert.equal(start.status,201);
    const {id}=await start.json();
    passDb.prepare('UPDATE local_test_passes SET expires_at=? WHERE student_id=?').run(Date.now()-1,studentId);
    passDb.close();
    assert.equal((await access()).expiresAt,null);
    assert.equal((await send('/api/jamb/mock-sessions/submit',{id,answers:{}})).status,200);
    console.log('PASS: daily limits, welcome mock, countdown, and test pass expiry');
    process.exitCode=0;
  }else{
  const unauthorizedAdmin=await fetch(base+'/admin',{headers:{Cookie:cookie}});assert.equal(unauthorizedAdmin.status,403);
  const studentHome=await (await fetch(base+'/',{headers:{Cookie:cookie}})).text();
  assert.doesNotMatch(studentHome,/window\.STUDYNAIJA_ADMIN_ENTRY=true/);
  assert.match(studentHome,/You are signed in to your local StudyNaija account/);
  assert.doesNotMatch(studentHome,/Redeem an Owner invitation code/);
  assert.equal((await fetch(base+'/admin/',{headers:{Cookie:cookie}})).status,403);
  assert.equal((await fetch(base+'/api/admin/overview',{headers:{Cookie:cookie}})).status,403);
  for(const path of ownerPaths){
    assert.equal((await fetch(base+path,{headers:{Cookie:cookie}})).status,403);
  }
  const ownerSession=await fetch(base+'/auth/login',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:ownerEmail,password:ownerPassword})
  });
  const activeOwner=ownerSession.headers.get('set-cookie').split(';')[0];
  const searchPath=base+'/api/admin/search?q=Test%20Student';
  assert.equal((await fetch(searchPath,{headers:{Cookie:cookie}})).status,403);
  const ownerSearch=await (await fetch(searchPath,{headers:{Cookie:activeOwner}})).json();
  assert.ok(ownerSearch.students.some(student=>student.name==='Test Student'));
  const submitSupport=data=>fetch(base+'/support',{method:'POST',body:new URLSearchParams(data)});
  const ticket=await submitSupport({action:'create',email:'help@example.test',category:'Login or account',message:'I need help signing in.'});
  assert.equal(ticket.status,201);
  const receipt=await ticket.text().then(html=>/readonly value="([a-f0-9]{64})"/.exec(html)?.[1]);
  assert.ok(receipt);
  const supportInbox=base+'/api/admin/support';
  assert.equal((await fetch(supportInbox,{headers:{Cookie:cookie}})).status,403);
  const {tickets}=await (await fetch(supportInbox,{headers:{Cookie:activeOwner}})).json();
  assert.equal(tickets[0].message,'I need help signing in.');
  assert.equal((await fetch(supportInbox,{method:'PUT',headers:{Cookie:activeOwner},body:JSON.stringify({id:tickets[0].id,reply:'Use the recovery page.',resolved:true})})).status,200);
  const reply=await (await submitSupport({action:'check',receipt})).text();
  assert.match(reply,/Resolved/);
  assert.match(reply,/Use the recovery page\./);
  const guidePath=base+'/api/jamb/guide';
  const editGuide=(method,session,data,origin=base)=>fetch(guidePath,{
    method,headers:{Cookie:session,Origin:origin,'Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined
  });
  const guideDraft={title:'JAMB guide',videoUrl:'https://youtu.be/iT1d1kqZGh4',checklist:'Check your exam slip.'};
  assert.equal((await fetch(guidePath)).status,401);
  assert.deepEqual(await (await editGuide('GET',cookie)).json(),{guide:null});
  assert.equal((await editGuide('PUT',cookie,guideDraft)).status,403);
  assert.equal((await editGuide('PUT',activeOwner,guideDraft,'https://example.test')).status,403);
  assert.equal((await editGuide('PUT',activeOwner,{...guideDraft,videoUrl:'https://youtu.be.example.test/iT1d1kqZGh4'})).status,400);
  assert.equal((await editGuide('PUT',activeOwner,guideDraft)).status,200);
  assert.equal((await (await editGuide('GET',cookie)).json()).guide.videoId,'iT1d1kqZGh4');
  assert.equal((await editGuide('PUT',activeOwner,{...guideDraft,title:'Updated guide'})).status,200);
  assert.equal((await (await editGuide('GET',cookie)).json()).guide.title,'Updated guide');
  assert.equal((await editGuide('DELETE',cookie)).status,403);
  assert.equal((await editGuide('DELETE',activeOwner)).status,200);
  assert.deepEqual(await (await editGuide('GET',cookie)).json(),{guide:null});
  const directory=await fetch(base+'/api/admin/students',{headers:{Cookie:activeOwner}});
  assert.equal(directory.status,200);
  const {students}=await directory.json();
  assert.equal(students.length,1);
  const [{id,name,level}]=students;
  assert.deepEqual({name,level},{name:'Test Student',level:'SS3'});
  const detailPath='/api/admin/student?id='+encodeURIComponent(id);
  const detail=await fetch(base+detailPath,{headers:{Cookie:activeOwner}});
  assert.equal(detail.status,200);
  const profile=await detail.json();
  assert.deepEqual(profile.student.subjects,student.subjects);
  assert.deepEqual(profile.attempts,[]);
  assert.equal((await fetch(base+detailPath,{headers:{Cookie:cookie}})).status,403);
  assert.equal((await fetch(base+'/api/admin/student?id=unknown',{headers:{Cookie:activeOwner}})).status,404);
  assert.equal((await fetch(base+'/api/admin/students',{headers:{Cookie:cookie}})).status,403);
  assert.equal((await fetch(base+'/api/admin/students')).status,401);
  const passesPath=base+'/api/admin/test-passes';
  const changePass=(method,body,session=activeOwner)=>fetch(passesPath,{
    method,headers:{Cookie:session,'content-type':'application/json'},body:JSON.stringify(body)
  });
  assert.equal((await changePass('POST',{studentId:id},cookie)).status,403);
  assert.equal((await changePass('POST',{studentId:id})).status,201);
  assert.equal((await changePass('POST',{studentId:id})).status,409);
  const {passes:[pass]}=await (await fetch(passesPath,{headers:{Cookie:activeOwner}})).json();
  assert.equal(pass.status,'Active');
  assert.equal(pass.expiresAt-pass.issuedAt,86400000);
  assert.equal((await changePass('DELETE',{studentId:id,issuedAt:pass.issuedAt})).status,200);
  const {passes:[revoked]}=await (await fetch(passesPath,{headers:{Cookie:activeOwner}})).json();
  assert.equal(revoked.status,'Revoked');
  assert.equal((await changePass('POST',{studentId:id})).status,201);
  const duplicate=await fetch(base+'/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(student),redirect:'manual'});assert.equal(duplicate.status,409);
  const requestTeacher=()=>fetch(base+'/api/teacher-requests',{
    method:'POST',headers:{Cookie:cookie,'content-type':'application/json'},
    body:JSON.stringify({teacher:'Example Teacher',subject:'Biology'})
  });
  assert.equal((await requestTeacher()).status,201);
  assert.equal((await requestTeacher()).status,409);
  const requestsPath=base+'/api/admin/teacher-requests';
  assert.equal((await fetch(requestsPath,{headers:{Cookie:cookie}})).status,403);
  const {requests:[teacherRequest]}=await (await fetch(requestsPath,{headers:{Cookie:activeOwner}})).json();
  assert.equal(teacherRequest.status,'Pending');
  assert.equal((await fetch(requestsPath,{
    method:'PATCH',headers:{Cookie:activeOwner,'content-type':'application/json'},
    body:JSON.stringify({id:teacherRequest.id})
  })).status,200);
  const {requests:[reviewedRequest]}=await (await fetch(requestsPath,{headers:{Cookie:activeOwner}})).json();
  assert.equal(reviewedRequest.status,'Reviewed');
  const inviteResponse=await fetch(base+'/api/admin/invitations',{
    method:'POST',headers:{Cookie:activeOwner,'content-type':'application/json'},
    body:JSON.stringify({name:'Test Teacher',email,subject:'Biology'})
  });
  assert.equal(inviteResponse.status,201);
  const {code}=await inviteResponse.json();
  const ownerInviteUrl=base+'/teacher-join?invite='+code;
  assert.match(await (await fetch(ownerInviteUrl,{headers:{Cookie:cookie}})).text(),/Accept your teaching invitation/);
  assert.equal((await fetch(ownerInviteUrl,{headers:{Cookie:activeOwner}})).status,403);
  const redeem=()=>fetch(base+'/api/teacher/redeem',{
    method:'POST',headers:{Cookie:cookie,'content-type':'application/json'},
    body:JSON.stringify({code})
  });
  assert.equal((await redeem()).status,200);
  assert.equal((await redeem()).status,409);
  const teacherStatus=await (await fetch(base+'/api/admin/status',{headers:{Cookie:cookie}})).json();
  assert.deepEqual(teacherStatus,{owner:false,teacher:{name:'Test Teacher',subject:'Biology'}});
  const rosterPath=base+'/api/admin/teachers';
  assert.equal((await fetch(rosterPath,{headers:{Cookie:cookie}})).status,403);
  const roster=await (await fetch(rosterPath,{headers:{Cookie:activeOwner}})).json();
  assert.deepEqual(roster.teachers,[{name:'Test Teacher',subject:'Biology'}]);
  const classroomPath=base+'/api/classrooms';
  const classroomAction=(path,session,body)=>fetch(classroomPath+path,{
    method:'POST',headers:{Cookie:session,'content-type':'application/json'},body:JSON.stringify(body)
  });
  const roomDraft={title:'SS3 Biology',meetingUrl:'https://meet.google.com/abc-defg-hij',startsAt:Date.now()+3600000};
  assert.equal((await classroomAction('',activeOwner,roomDraft)).status,403);
  assert.equal((await classroomAction('',cookie,{...roomDraft,meetingUrl:'https://meet.google.com.example.test/abc-defg-hij'})).status,400);
  assert.equal((await classroomAction('',cookie,roomDraft)).status,201);
  const teacherRooms=await (await fetch(classroomPath,{headers:{Cookie:cookie}})).json();
  assert.equal(teacherRooms.canTeach,true);
  const room=teacherRooms.classes[0];
  assert.match(room.code,/^[a-f0-9]{16}$/);
  for(let i=0;i<2;i++){
    const memberResponse=await fetch(base+'/auth/register',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({...student,fullName:'Class Student '+i,email:'class-fixture-'+i+'@example.test'})
    });
    assert.equal(memberResponse.status,201);
    const member=memberResponse.headers.get('set-cookie').split(';')[0];
    const getRooms=async()=> (await fetch(classroomPath,{headers:{Cookie:member}})).json();
    assert.deepEqual(await getRooms(),{canTeach:false,classes:[]});
    assert.equal((await classroomAction('/join',member,{code:room.code})).status,200);
    assert.equal((await classroomAction('/join',member,{code:room.code})).status,200);
    const {classes}=await getRooms();
    assert.equal(classes.length,1);
    assert.equal(classes[0].meetingUrl,roomDraft.meetingUrl);
    assert.equal(classes[0].code,null);
  }
  const otherSchool=await fetch(base+'/auth/register',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({...student,email:'other-school@example.test',city:'Another City'})
  });
  assert.equal(otherSchool.status,201);
  const otherCookie=otherSchool.headers.get('set-cookie').split(';')[0];
  assert.equal((await classroomAction('/join',otherCookie,{code:room.code})).status,403);
  assert.deepEqual((await (await fetch(classroomPath,{headers:{Cookie:otherCookie}})).json()).classes,[]);
  const directLinkResponse=await fetch(base+'/auth/teacher-invite/create',{method:'POST',headers:{Cookie:cookie}});
  assert.equal(directLinkResponse.status,201);
  const {token:directToken}=await directLinkResponse.json();
  const invitePage=await (await fetch(base+'/teacher-join?invite='+directToken)).text();
  assert.ok(invitePage.includes('/register?teacherInvite='+directToken));
  const invitedSignup=await (await fetch(base+'/register?teacherInvite='+directToken)).text();
  assert.ok(invitedSignup.includes('data-teacher-invite="'+directToken+'"'));
  const fixtureDb=new DatabaseSync(database);
  try{
    const getUser=mail=>fixtureDb.prepare('SELECT * FROM standalone_users WHERE email=?').get(mail);
    let delivered;
    const handle=teacherInvites({
      db:fixtureDb,schoolFor:user=>JSON.stringify([user.school_name,user.city,user.state].map(s=>s.toLowerCase())),
      json:(status,body)=>({status,body}),canDeliver:()=>true,domainAllowed:mail=>mail==='class-fixture-0@example.test',
      sendCode:async(mail,code)=>{delivered={mail,code}}
    });
    const recipient=getUser('class-fixture-0@example.test');
    assert.equal((await handle('/auth/teacher-invite/send',getUser(email),{invite:directToken,subject:'Biology'})).status,403);
    assert.equal((await handle('/auth/teacher-invite/send',recipient,{invite:directToken,subject:'Biology'})).status,200);
    assert.equal(delivered.mail,recipient.email);
    assert.equal((await handle('/auth/teacher-invite/verify',recipient,{invite:directToken,code:'0'.repeat(32)})).status,400);
    assert.equal((await handle('/auth/teacher-invite/verify',recipient,{invite:directToken,code:delivered.code})).status,200);
    assert.equal((await handle('/auth/teacher-invite/verify',recipient,{invite:directToken,code:delivered.code})).status,404);
    assert.equal(fixtureDb.prepare('SELECT subject FROM teacher_memberships WHERE user_id=?').get(recipient.id).subject,'Biology');
  }finally{fixtureDb.close()}
  const schoolPractice=await fetch(base+'/api/school/submit',{
    method:'POST',headers:{Cookie:cookie,'content-type':'application/json'},
    body:JSON.stringify({board:'NECO',subject:'Biology',answers:Array(8).fill(null)})
  });
  assert.equal(schoolPractice.status,200);
  assert.equal((await schoolPractice.json()).score,0);
  const exams=await (await fetch(base+detailPath,{headers:{Cookie:activeOwner}})).json();
  assert.deepEqual(exams.attempts.map(({board,practice,score})=>({board,practice,score})),[
    {board:'NECO',practice:'Biology',score:0}
  ]);
  const questionDraft={board:'JAMB',subject:'Biology',question:'Which organ pumps blood?',options:['Lung','Heart','Kidney','Skin'],correct:1,explanation:'The heart pumps blood.'};
  const publishQuestion=(session,draft)=>fetch(base+'/api/admin/questions',{
    method:'POST',headers:{Cookie:session,'content-type':'application/json'},body:JSON.stringify(draft)
  });
  assert.equal((await publishQuestion(cookie,questionDraft)).status,403);
  assert.equal((await publishQuestion(activeOwner,{...questionDraft,correct:7})).status,400);
  assert.equal((await publishQuestion(activeOwner,questionDraft)).status,201);
  const extra=base+'/api/extra-practice?board=JAMB&subject=Biology';
  const {questions}=await (await fetch(extra,{headers:{Cookie:cookie}})).json();
  assert.equal(questions.length,1);
  assert.deepEqual(Object.keys(questions[0]).sort(),['id','options','question']);
  const extraResult=await fetch(extra,{
    method:'POST',headers:{Cookie:cookie,'content-type':'application/json'},
    body:JSON.stringify({items:[{id:questions[0].id,answer:1}]})
  });
  assert.equal(extraResult.status,200);
  assert.equal((await extraResult.json()).score,100);
  const managePath=base+'/api/admin/questions';
  assert.equal((await fetch(managePath,{headers:{Cookie:cookie}})).status,403);
  const setArchive=archived=>fetch(managePath+'/status',{
    method:'PATCH',headers:{Cookie:activeOwner,'content-type':'application/json'},
    body:JSON.stringify({id:questions[0].id,archived})
  });
  assert.equal((await setArchive(true)).status,200);
  assert.deepEqual((await (await fetch(extra,{headers:{Cookie:cookie}})).json()).questions,[]);
  const archivedResult=await fetch(extra,{
    method:'POST',headers:{Cookie:cookie,'content-type':'application/json'},
    body:JSON.stringify({items:[{id:questions[0].id,answer:1}]})
  });
  assert.equal((await archivedResult.json()).score,100);
  assert.equal((await setArchive(false)).status,200);
  assert.equal((await (await fetch(extra,{headers:{Cookie:cookie}})).json()).questions.length,1);
  const mockYear=new Date().getUTCFullYear()+1;
  const jambCombo=['Use of English','Biology','Government','Commerce'];
  const writeJamb=async(path,body,method='POST',session=cookie)=>fetch(base+path,{
    method,headers:{Cookie:session,'content-type':'application/json'},body:JSON.stringify(body)
  });
  assert.equal((await writeJamb('/api/jamb/combination',{year:mockYear,subjects:jambCombo},'PUT')).status,200);
  const unavailableUtme=await writeJamb('/api/jamb/mock-sessions',{mode:'utme',examYear:mockYear,allowShort:true});
  assert.equal(unavailableUtme.status,409);
  assert.match((await unavailableUtme.json()).error,/60 Use of English questions and 40 per elective/);
  const presetPath='/api/admin/jamb-presets';
  const presets={quickMinutes:17,mockMinutes:40,target:250};
  assert.equal((await writeJamb(presetPath,presets,'PUT')).status,403);
  assert.equal((await writeJamb(presetPath,{...presets,target:401},'PUT',activeOwner)).status,400);
  assert.equal((await writeJamb(presetPath,presets,'PUT',activeOwner)).status,200);
  assert.deepEqual(await (await fetch(base+'/api/jamb/presets',{headers:{Cookie:cookie}})).json(),presets);
  const startMockResponse=await writeJamb('/api/jamb/mock-sessions',{mode:'quick',examYear:mockYear});
  assert.equal(startMockResponse.status,201);
  const sessionMock=await startMockResponse.json();
  assert.equal(sessionMock.questions.length,16);
  const reportPath='/api/jamb/question-reports', queuePath='/api/admin/question-reports';
  const cbtReport={sessionId:sessionMock.id,questionId:sessionMock.questions[0].id,reason:'Typo'};
  assert.equal((await writeJamb(reportPath,{...cbtReport,questionId:'missing'})).status,404);
  assert.equal((await writeJamb(reportPath,cbtReport)).status,200);
  assert.equal((await writeJamb(reportPath,cbtReport)).status,200);
  assert.equal((await fetch(base+queuePath,{headers:{Cookie:cookie}})).status,403);
  const readQueue=async()=> (await (await fetch(base+queuePath,{headers:{Cookie:activeOwner}})).json()).reports;
  assert.equal((await readQueue())[0].reports,1);
  assert.equal((await writeJamb(queuePath,{id:cbtReport.questionId},'PATCH',activeOwner)).status,200);
  assert.deepEqual(await readQueue(),[]);
  assert.ok(sessionMock.endAt>Date.now()+16*60000&&sessionMock.endAt<=Date.now()+17*60000);
  const uploaded=sessionMock.questions.find(item=>item.question===questionDraft.question);
  assert.ok(uploaded);
  assert.deepEqual(Object.keys(uploaded).sort(),['id','options','question','subject']);
  assert.equal((await setArchive(true)).status,200);
  const submitMockPath='/api/jamb/mock-sessions/submit';
  const mockSubmission={id:sessionMock.id,answers:{[uploaded.id]:1}};
  assert.equal((await writeJamb(submitMockPath,mockSubmission,'POST',activeOwner)).status,404);
  const score=await (await writeJamb(submitMockPath,mockSubmission)).json();
  assert.equal(score.correct,1);
  assert.equal(score.total,16);
  assert.equal(score.review.find(item=>item.id===uploaded.id).correctAnswer,1);
  assert.deepEqual(await (await writeJamb(submitMockPath,{...mockSubmission,answers:{}})).json(),score);
  const savedHistory=await (await fetch(base+'/api/jamb/history',{headers:{Cookie:cookie}})).json();
  assert.equal(savedHistory.attempts.length,1);
  assert.equal(savedHistory.attempts[0].score,score.percent);
  assert.equal((await setArchive(false)).status,200);
  const secondMock=await (await writeJamb('/api/jamb/mock-sessions',{mode:'full',examYear:mockYear})).json();
  const unseenBiology=secondMock.questions.filter(item=>item.subject==='Biology');
  assert.equal(unseenBiology.length,8);
  assert.ok(unseenBiology.every(item=>item.id!==uploaded.id));
  const partialAnswers=Object.fromEntries(unseenBiology.slice(0,7).map(item=>[item.id,0]));
  assert.equal((await writeJamb(submitMockPath,{id:secondMock.id,answers:partialAnswers})).status,200);
  const shortMockResponse=await writeJamb('/api/jamb/mock-sessions',{mode:'quick',examYear:mockYear});
  assert.equal(shortMockResponse.status,409);
  assert.deepEqual((await shortMockResponse.json()).shorter,[{subject:'Biology',available:1}]);
  const shortMock=await (await writeJamb('/api/jamb/mock-sessions',{mode:'quick',examYear:mockYear,allowShort:true})).json();
  const lastBiology=shortMock.questions.filter(item=>item.subject==='Biology');
  assert.deepEqual(lastBiology.map(item=>item.id),[unseenBiology[7].id]);
  assert.equal((await writeJamb(submitMockPath,{id:shortMock.id,answers:{[lastBiology[0].id]:0}})).status,200);
  const nextCycle=await (await writeJamb('/api/jamb/mock-sessions',{mode:'quick',examYear:mockYear})).json();
  assert.ok(nextCycle.questions.some(item=>item.id===uploaded.id));
  const retryQuestion=nextCycle.questions.find(item=>item.id===uploaded.id);
  assert.equal((await writeJamb(submitMockPath,{id:nextCycle.id,answers:{[retryQuestion.id]:0}})).status,200);
  const reviewPath='/api/jamb/review-mistakes';
  const missed=await (await fetch(base+reviewPath,{headers:{Cookie:cookie}})).json();
  const correction=missed.questions.find(item=>item.question===questionDraft.question);
  assert.ok(correction);
  assert.deepEqual(Object.keys(correction).sort(),['id','options','question','subject']);
  const retry=await writeJamb(reviewPath,{items:[{id:correction.id,answer:1}]});
  assert.equal(retry.status,200);
  assert.equal((await retry.json()).score,100);
  assert.equal((await writeJamb(reviewPath,{items:[{id:correction.id,answer:1}]},'POST',activeOwner)).status,409);
  const historyAfterReview=await (await fetch(base+'/api/jamb/history',{headers:{Cookie:cookie}})).json();
  assert.equal(historyAfterReview.attempts.length,4);
  const otherBank=await (await fetch(base+'/api/extra-practice?board=WAEC&subject=Biology',{headers:{Cookie:cookie}})).json();
  assert.deepEqual(otherBank.questions,[]);
  const batch={board:'NECO',subject:'Biology',questions:[
    questionDraft,{...questionDraft,question:'Which organ filters blood?',correct:2,explanation:'The kidneys filter blood.'}
  ]};
  const publishBatch=(session,body)=>fetch(base+'/api/admin/questions/bulk',{
    method:'POST',headers:{Cookie:session,'content-type':'application/json'},body:JSON.stringify(body)
  });
  const batchBank=()=>fetch(base+'/api/extra-practice?board=NECO&subject=Biology',{headers:{Cookie:cookie}}).then(response=>response.json());
  assert.equal((await publishBatch(cookie,batch)).status,403);
  const rejectedBatch=await publishBatch(activeOwner,{...batch,questions:[batch.questions[0],{...batch.questions[1],correct:9}]});
  assert.equal(rejectedBatch.status,400);
  assert.match((await rejectedBatch.json()).error,/Row 2/);
  assert.deepEqual((await batchBank()).questions,[]);
  const publishedBatch=await publishBatch(activeOwner,batch);
  assert.equal(publishedBatch.status,201);
  assert.equal((await publishedBatch.json()).published,2);
  assert.equal((await batchBank()).questions.length,2);
  const questionEditor=readFileSync(new URL('../features/admin-stage6.js',import.meta.url),'utf8');
  const parser=questionEditor.slice(questionEditor.indexOf('function readQuestionRows('),questionEditor.indexOf('function setupBulkQuestions('));
  const englishCsv=readFileSync(new URL('../question-batches/JAMB-Use-of-English.csv',import.meta.url),'utf8');
  const englishRows=runInNewContext(parser+'\nreadQuestionRows(csv,",")',{csv:englishCsv});
  assert.equal(englishRows.length,120);
  const englishQuestions=englishRows.map(([question,a,b,c,d,answer,explanation])=>({
    question,options:[a,b,c,d],correct:'ABCD'.indexOf(answer),explanation
  }));
  const englishBatch=await publishBatch(activeOwner,{board:'JAMB',subject:'English',questions:englishQuestions});
  assert.equal(englishBatch.status,201);
  assert.equal((await englishBatch.json()).published,120);
  const englishPractice=base+'/api/extra-practice?board=JAMB&subject=English';
  const englishResult=await (await fetch(englishPractice,{headers:{Cookie:cookie}})).json();
  assert.equal(englishResult.questions.length,8);
  const sample=englishResult.questions[0];
  const answer=englishQuestions.find(row=>row.question===sample.question).correct;
  const grade=await fetch(englishPractice,{
    method:'POST',headers:{Cookie:cookie,'content-type':'application/json'},
    body:JSON.stringify({items:[{id:sample.id,answer}]})
  });
  assert.equal((await grade.json()).score,100);
  const mathCsv=readFileSync(new URL('../question-batches/JAMB-Mathematics.csv',import.meta.url),'utf8');
  const mathRows=runInNewContext(parser+'\nreadQuestionRows(csv,",")',{csv:mathCsv});
  assert.equal(mathRows.length,120);
  const mathQuestions=mathRows.map(([question,a,b,c,d,answer,explanation])=>({
    question,options:[a,b,c,d],correct:'ABCD'.indexOf(answer),explanation
  }));
  const mathBatch=await publishBatch(activeOwner,{board:'JAMB',subject:'Mathematics',questions:mathQuestions});
  assert.equal(mathBatch.status,201);
  assert.equal((await mathBatch.json()).published,120);
  const mathPractice=await fetch(base+'/api/extra-practice?board=JAMB&subject=Mathematics',{headers:{Cookie:cookie}});
  assert.equal((await mathPractice.json()).questions.length,8);
  const biologyCsv=readFileSync(new URL('../question-batches/JAMB-Biology.csv',import.meta.url),'utf8');
  const biologyRows=runInNewContext(parser+'\nreadQuestionRows(csv,",")',{csv:biologyCsv});
  assert.equal(biologyRows.length,120);
  const biologyQuestions=biologyRows.map(([question,a,b,c,d,answer,explanation])=>({
    question,options:[a,b,c,d],correct:'ABCD'.indexOf(answer),explanation
  }));
  const biologyBatch=await publishBatch(activeOwner,{board:'JAMB',subject:'Biology',questions:biologyQuestions});
  assert.equal(biologyBatch.status,201);
  assert.equal((await biologyBatch.json()).published,120);
  const biologyPractice=await fetch(extra,{headers:{Cookie:cookie}});
  const {questions:biologySample}=await biologyPractice.json();
  assert.equal(biologySample.length,8);
  assert.ok(biologySample.every(item=>biologyQuestions.some(row=>row.question===item.question)));
  const agricultureCsv=readFileSync(new URL('../question-batches/JAMB-Agriculture.csv',import.meta.url),'utf8');
  const agricultureRows=runInNewContext(parser+'\nreadQuestionRows(csv,",")',{csv:agricultureCsv});
  assert.equal(agricultureRows.length,120);
  const agricultureQuestions=agricultureRows.map(([question,a,b,c,d,answer,explanation])=>({
    question,options:[a,b,c,d],correct:'ABCD'.indexOf(answer),explanation
  }));
  const agricultureBatch=await publishBatch(activeOwner,{board:'JAMB',subject:'Agriculture',questions:agricultureQuestions});
  assert.equal(agricultureBatch.status,201);
  assert.equal((await agricultureBatch.json()).published,120);
  const agriculturePractice=await fetch(base+'/api/extra-practice?board=JAMB&subject=Agriculture',{headers:{Cookie:cookie}});
  assert.equal((await agriculturePractice.json()).questions.length,8);
  const {catalogue}=await (await fetch(base+'/api/jamb/bank',{headers:{Cookie:cookie}})).json();
  for(const subject of catalogue){
    const question='Catalogue import fixture for '+subject;
    const result=await publishBatch(activeOwner,{board:'JAMB',subject,questions:[{...questionDraft,question}]});
    assert.equal(result.status,201,subject);
    const bankName={'Use of English':'English','Literature in English':'Literature'}[subject]||subject;
    const practice=await fetch(base+'/api/extra-practice?board=JAMB&subject='+encodeURIComponent(bankName),{headers:{Cookie:cookie}});
    assert.ok((await practice.json()).questions.some(row=>row.question===question),subject);
  }
  assert.equal((await publishBatch(activeOwner,{board:'WAEC',subject:'Arabic',questions:[questionDraft]})).status,400);
  const largeBatch={board:'JAMB',subject:'Commerce',questions:Array.from({length:500},(_,index)=>({
    ...questionDraft,question:'Large import fixture '+index
  }))};
  const largeImport=await publishBatch(activeOwner,largeBatch);
  assert.equal(largeImport.status,201);
  assert.equal((await largeImport.json()).published,500);
  const duplicateDatabase=await publishBatch(activeOwner,{...largeBatch,questions:[
    {...questionDraft,question:'Atomic import control question'},
    {...questionDraft,question:'  LARGE IMPORT FIXTURE 200  '}
  ]});
  assert.equal(duplicateDatabase.status,409);
  assert.match((await duplicateDatabase.json()).error,/rows 2/);
  const atomicSearch=await fetch(base+'/api/admin/questions?q=Atomic+import+control+question',{headers:{Cookie:activeOwner}});
  assert.deepEqual((await atomicSearch.json()).questions,[]);
  const duplicateFile=await publishBatch(activeOwner,{...largeBatch,questions:[questionDraft,questionDraft]});
  assert.equal(duplicateFile.status,400);
  assert.match((await duplicateFile.json()).error,/Row 2/);
  const editedProfile={name:'Updated Student',class:'NECO candidate',subjects:['Biology','Chemistry','Mathematics','Physics','English']};
  const savedProfile=await fetch(base+'/api/me',{
    method:'PUT',headers:{Cookie:cookie,'content-type':'application/json'},body:JSON.stringify(editedProfile)
  });
  assert.equal(savedProfile.status,200);
  const invalidProfile=await fetch(base+'/api/me',{
    method:'PUT',headers:{Cookie:cookie,'content-type':'application/json'},body:JSON.stringify({...editedProfile,subjects:[]})
  });
  assert.equal(invalidProfile.status,400);
  const loggedOut=await fetch(base+'/auth/logout',{method:'POST',headers:{Cookie:cookie}});assert.equal(loggedOut.status,200);
  assert.equal((await fetch(base+'/api/me',{headers:{Cookie:cookie}})).status,401);
  assert.equal((await fetch(base+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:'bad-password'})})).status,401);
  const loggedIn=await fetch(base+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});assert.equal(loggedIn.status,200);
  assert.ok(loggedIn.headers.get('set-cookie'));
  const freshCookie=loggedIn.headers.get('set-cookie').split(';')[0];
  const afterLogin=await (await fetch(base+'/api/me',{headers:{Cookie:freshCookie}})).json();
  assert.deepEqual(afterLogin.profile,editedProfile);
  const profileSettings=base+'/api/profile-settings';
  const beforeSettings=await (await fetch(profileSettings,{headers:{Cookie:freshCookie}})).json();
  assert.deepEqual(beforeSettings,{school:{name:student.school,city:student.city,state:student.state},exams:student.examTypes});
  const setProfile=(section,body,session=freshCookie)=>fetch(profileSettings,{
    method:'PUT',headers:{Cookie:session,'content-type':'application/json',Origin:base},
    body:JSON.stringify({section,...body})
  });
  assert.equal((await setProfile('personal',{name:'Final Student Name',class:'SS2'})).status,200);
  assert.equal((await setProfile('study',{subjects:['Biology','Chemistry'],exams:['NECO']})).status,200);
  assert.equal((await setProfile('study',{subjects:['Biology'],exams:[]})).status,400);
  assert.equal((await setProfile('school',{name:'Different School'})).status,400);
  assert.equal((await setProfile('study',{subjects:['Biology'],exams:['NECO']},activeOwner)).status,403);
  const savedSettings=await (await fetch(profileSettings,{headers:{Cookie:freshCookie}})).json();
  assert.deepEqual(savedSettings,{school:beforeSettings.school,exams:['NECO']});
  const savedStudent=await (await fetch(base+'/api/me',{headers:{Cookie:freshCookie}})).json();
  assert.deepEqual(savedStudent.profile,{name:'Final Student Name',class:'SS2',subjects:['Biology','Chemistry']});

  const helperEmail='help-fixture@example.test';
  const ask=await fetch(base+'/auth/help/create',{
    method:'POST',headers:{Cookie:freshCookie,'content-type':'application/json'},
    body:JSON.stringify({email:helperEmail,title:'Private biology practice',question:'Explain cell division.',relationship:'Guardian'})
  });
  assert.equal(ask.status,201);
  const {token:questionToken}=await ask.json();
  const questionUrl=base+'/help?token='+questionToken;
  const publicPreview=await (await fetch(questionUrl)).text();
  assert.doesNotMatch(publicPreview,/Explain cell division/);
  assert.match(publicPreview,/class="auth-page help-page"/);
  const helperLogin=await (await fetch(base+'/login?helpInvite='+questionToken)).text();
  assert.match(helperLogin,/class="auth-page account-login"/);
  assert.match(helperLogin,/class="account-welcome"/);
  const signupPage=await (await fetch(base+'/register?helpInvite='+questionToken)).text();
  assert.match(signupPage,/Create a helper account/);
  assert.doesNotMatch(signupPage,/name="examTypes"/);
  const helper=await fetch(base+'/auth/register',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:helperEmail,fullName:'Test Guardian',password:'fixture-helper-password',helpInvite:questionToken})
  });
  assert.equal(helper.status,201);
  const helperCookie=helper.headers.get('set-cookie').split(';')[0];
  const visit=async session=>fetch(questionUrl,{headers:{Cookie:session}});
  assert.equal((await visit(activeOwner)).status,403);
  assert.doesNotMatch(await (await visit(helperCookie)).text(),/Explain cell division/);
  const helperInbox=async()=> (await fetch(base+'/help?inbox=1',{headers:{Cookie:helperCookie}})).text();
  assert.match(await helperInbox(),/No verified questions/);
  const codeForHelp='31415926'.repeat(4);
  const fixture=new DatabaseSync(database);
  try{
    fixture.prepare('UPDATE help_questions SET verification_hash=?,verification_expires=? WHERE token_hash=?')
      .run(sessionHash(codeForHelp),Date.now()+60000,sessionHash(questionToken));
  }finally{fixture.close()}
  const helpPost=(action,body,session=helperCookie)=>fetch(base+'/auth/help/'+action,{
    method:'POST',headers:{'content-type':'application/json',Cookie:session},
    body:JSON.stringify({token:questionToken,...body})
  });
  assert.equal((await helpPost('reply',{reply:'Test reply'})).status,403);
  assert.equal((await helpPost('verify',{code:codeForHelp})).status,200);
  assert.match(await (await visit(helperCookie)).text(),/Explain cell division/);
  const inbox=await helperInbox();
  assert.match(inbox,/Private biology practice/);
  assert.match(inbox,/Awaiting reply/);
  const [inboxLink,questionId]=inbox.match(/\/help\?question=(\d+)/);
  assert.equal((await fetch(base+inboxLink,{headers:{Cookie:freshCookie}})).status,404);
  assert.match(await (await fetch(base+inboxLink,{headers:{Cookie:helperCookie}})).text(),/Explain cell division/);
  const inboxReply=await fetch(base+'/auth/help/reply',{
    method:'POST',headers:{'content-type':'application/json',Cookie:helperCookie},
    body:JSON.stringify({questionId:Number(questionId),reply:'Test reply'})
  });
  assert.equal(inboxReply.status,200);
  assert.match(await helperInbox(),/Answered/);
  assert.equal((await helpPost('reply',{reply:'Second reply'})).status,409);
  const questionsPage=await (await fetch(base+'/help',{headers:{Cookie:freshCookie}})).text();
  assert.match(questionsPage,/Test reply/);
  assert.match(questionsPage,/class="auth-page help-page"/);
  const closeFixture=new DatabaseSync(database);
  let helpId;
  try{helpId=closeFixture.prepare('SELECT id FROM help_questions WHERE token_hash=?').get(sessionHash(questionToken)).id}
  finally{closeFixture.close()}
  assert.equal((await helpPost('report',{id:helpId,reason:'pressure'},helperCookie)).status,403);
  assert.equal((await helpPost('report',{id:helpId,reason:'pressure'},freshCookie)).status,200);
  assert.equal((await fetch(base+'/api/admin/help-reports',{headers:{Cookie:freshCookie}})).status,403);
  const reports=async()=> (await (await fetch(base+'/api/admin/help-reports',{headers:{Cookie:activeOwner}})).json()).reports;
  const [report]=await reports();
  assert.deepEqual(Object.keys(report).sort(),['category','id','reportedAt','reviewedAt']);
  assert.equal(report.category,'Pressure to share personal information or meet');
  assert.equal(report.reviewedAt,null);
  assert.equal((await helpPost('review-report',{id:report.id},freshCookie)).status,403);
  assert.equal((await helpPost('review-report',{id:report.id},activeOwner)).status,200);
  assert.ok((await reports())[0].reviewedAt);
  assert.equal((await visit(helperCookie)).status,404);
  assert.equal((await fetch(base+inboxLink,{headers:{Cookie:helperCookie}})).status,404);
  assert.match(await helperInbox(),/No verified questions/);
  const simpleSignupPage=await (await fetch(base+'/register')).text();
  assert.doesNotMatch(simpleSignupPage,/<(?:select|input)[^>]+name="(?:examTypes|subjects|school|class)"/);
  const simpleSignup=await fetch(base+'/auth/register',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({fullName:'New Student',email:'simplified-signup@example.test',password:'fixture-simple-password'})
  });
  assert.equal(simpleSignup.status,201);
  const simpleCookie=simpleSignup.headers.get('set-cookie').split(';')[0];
  const simpleSettings=async()=> (await fetch(base+'/api/profile-settings',{headers:{Cookie:simpleCookie}})).json();
  assert.deepEqual(await simpleSettings(),{school:{name:null,city:null,state:null},exams:[]});
  assert.equal((await setProfile('school',{school:'Example School',city:'Zaria',state:'Kaduna'},simpleCookie)).status,200);
  assert.equal((await setProfile('school',{school:'Different School',city:'Zaria',state:'Kaduna'},simpleCookie)).status,409);
  assert.equal((await setProfile('study',{subjects:['English'],exams:['JAMB']},simpleCookie)).status,200);
  assert.deepEqual(await simpleSettings(),{school:{name:'Example School',city:'Zaria',state:'Kaduna'},exams:['JAMB']});
  const updatedPassword='updated-local-owner-password';
  const changePassword=(session,currentPassword)=>fetch(base+'/auth/owner-password',{
    method:'POST',headers:{Cookie:session,'content-type':'application/json',Origin:base},
    body:JSON.stringify({currentPassword,newPassword:updatedPassword})
  });
  assert.equal((await changePassword(loggedIn.headers.get('set-cookie').split(';')[0],ownerPassword)).status,403);
  assert.equal((await changePassword(activeOwner,'incorrect-password')).status,400);
  const secondOwnerLogin=await fetch(base+'/auth/login',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:ownerEmail,password:ownerPassword})
  });
  const secondOwnerCookie=secondOwnerLogin.headers.get('set-cookie').split(';')[0];
  assert.equal((await changePassword(activeOwner,ownerPassword)).status,200);
  for(const session of [activeOwner,secondOwnerCookie]){
    const account=await (await fetch(base+'/auth/me',{headers:{Cookie:session}})).json();
    assert.equal(account.authenticated,false);
  }
  for(const [password,expected] of [[ownerPassword,401],[updatedPassword,200]]){
    const result=await fetch(base+'/auth/login',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:ownerEmail,password})
    });
    assert.equal(result.status,expected);
  }
  console.log('PASS: registration, student login and logout, owner login, admin startup order and role separation');
  }
}finally{
  server.kill();
  await closed;
  rmSync(scratch,{recursive:true,force:true});
}


