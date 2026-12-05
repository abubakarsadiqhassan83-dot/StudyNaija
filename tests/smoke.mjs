import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import worker from '../dist/server/index.js';
import {BANK} from '../worker/jamb-bank.js';

const db=new DatabaseSync(':memory:');
for(const migration of ['0000_student_accounts','0001_study_notes','0002_jamb_mock_attempts','0003_jamb_combinations','0004_school_exam_practice','0005_mock_examination_year','0006_teacher_invitations']){
  db.exec(readFileSync(new URL(`../drizzle/${migration}.sql`,import.meta.url),'utf8'));
}
const env={OWNER_EMAIL:"owner@study.test",DB:{prepare(sql){
  const statement=db.prepare(sql);
  return {bind(...args){return {
    first:()=>statement.get(...args)||null,
    all:()=>({results:statement.all(...args)}),
    run:()=>({meta:{changes:statement.run(...args).changes}})
  }}};
}}};
const year=new Date().getUTCFullYear()+1;
async function api(path,method='GET',body,person='student-a'){
  const headers={'oai-authenticated-user-id':person};
  if(person==='owner-fixture')headers['oai-authenticated-user-email']='owner@study.test';
  if(body)headers['content-type']='application/json';
  const req=new Request('https://study.test'+path,{method,headers,body:body?JSON.stringify(body):undefined});
  const res=await worker.fetch(req,env);
  return {status:res.status,data:await res.json()};
}
const bank=await api('/api/jamb/bank');
assert.equal(bank.data.catalogue.length,25);
assert.equal(Object.keys(bank.data.subjects).length,10);
assert.equal((await api('/api/jamb/combination?year='+year)).data.subjects,null);

const first=['Use of English','Government','Literature in English','Islamic Studies'];
const second=['Use of English','Government','Literature in English','Economics'];
const third=['Use of English','Government','Literature in English','Commerce'];
let result=await api('/api/jamb/combination','PUT',{year,subjects:first});
assert.equal(result.status,200);assert.equal(result.data.changesRemaining,1);
result=await api('/api/jamb/combination','PUT',{year,subjects:first});
assert.equal(result.status,200);assert.equal(result.data.changesRemaining,1);

const four=['English','Government','Literature','Islamic Studies'];
const answers=Object.fromEntries(four.flatMap(s=>BANK[s].map((q,i)=>[`${s}-${i}`,q[2]])));
result=await api('/api/jamb/submit','POST',{examYear:year,mode:'full',subjects:four,answers});
assert.equal(result.status,200);assert.equal(result.data.percent,100);

result=await api('/api/jamb/combination','PUT',{year,subjects:second});
assert.equal(result.status,200);assert.equal(result.data.changesRemaining,0);
result=await api('/api/jamb/combination','PUT',{year,subjects:third});
assert.equal(result.status,409);
result=await api('/api/jamb/submit','POST',{examYear:year,mode:'full',subjects:four,answers});
assert.equal(result.status,409);
assert.equal((await api('/api/jamb/history')).data.attempts.length,1);
assert.equal((await api('/api/jamb/history','GET',undefined,'student-b')).data.attempts.length,0);

const schoolAnswers=BANK.Biology.map(q=>q[2]);
for(const board of ['WAEC','NECO']){
  result=await api('/api/school/submit','POST',{board,subject:'Biology',answers:schoolAnswers});
  assert.equal(result.status,200);assert.equal(result.data.score,100);
}
assert.equal((await api('/api/school/history')).data.attempts.length,2);
result=await api('/api/school/essay','PUT',{board:'WAEC',subject:'Biology',text:'My practice answer'});
assert.equal(result.status,200);
assert.equal((await api('/api/school/essay?board=WAEC&subject=Biology')).data.draft,'My practice answer');
assert.equal((await api('/api/school/essay?board=NECO&subject=Biology')).data.draft,'');

const anon=await worker.fetch(new Request('https://study.test/api/me'),env);
assert.equal(anon.status,401);
const owner='owner-fixture';
assert.equal((await api('/api/admin/overview')).status,403);
const ownerSignIn=await worker.fetch(new Request('https://study.test/admin'),env);
assert.equal(ownerSignIn.status,200);
assert.match(await ownerSignIn.text(),/Sign in as owner/);
assert.equal((await worker.fetch(new Request('https://study.test/admin',{headers:{'oai-authenticated-user-id':'student-a'}}),env)).status,403);
assert.equal((await worker.fetch(new Request('https://study.test/admin',{headers:{'oai-authenticated-user-id':owner,'oai-authenticated-user-email':'owner@study.test'}}),env)).status,200);
assert.equal((await worker.fetch(new Request('https://study.test/admin',{headers:{'oai-authenticated-user-id':owner,'oai-authenticated-user-email':'someone@example.com'}}),env)).status,403);
assert.equal((await api('/api/admin/status','GET',undefined,owner)).data.owner,true);
const overview=await api('/api/admin/overview','GET',undefined,owner);
assert.equal(overview.status,200);assert.equal(overview.data.paymentsEnabled,false);
assert.deepEqual(overview.data.exams.map(x=>x.board),['JAMB','WAEC','NECO']);
assert.ok(overview.data.exams.every(x=>x.total>0&&x.recent===x.total));
assert.equal(overview.data.schoolAttempts,overview.data.exams[1].total+overview.data.exams[2].total);
assert.equal(overview.data.pendingInvitations,0);
let invite=await api('/api/admin/invitations','POST',{name:'Mr Test',email:'test@example.com',subject:'Government'},owner);
assert.equal(invite.status,201);assert.equal(invite.data.code.length,48);
const inviteCode=invite.data.code;
assert.equal((await api('/api/admin/overview','GET',undefined,owner)).data.pendingInvitations,1);
assert.equal((await api('/api/admin/invitations','GET',undefined,owner)).data.invitations.length,1);
assert.equal((await api('/api/teacher/redeem','POST',{code:inviteCode},'teacher-a')).status,200);
assert.equal((await api('/api/teacher/redeem','POST',{code:inviteCode},'teacher-b')).status,409);
assert.equal((await api('/api/admin/status','GET',undefined,'teacher-a')).data.teacher.subject,'Government');
assert.equal((await api('/api/admin/overview','GET',undefined,'teacher-a')).status,403);
assert.equal((await api('/api/admin/overview','GET',undefined,owner)).data.teachers,1);
invite=await api('/api/admin/invitations','POST',{name:'Aunty Test',email:'aunty@example.com',subject:'Literature'},owner);
const inviteId=(await api('/api/admin/invitations','GET',undefined,owner)).data.invitations[0].id;
assert.equal((await api('/api/admin/invitations/'+inviteId+'/revoke','POST',undefined,owner)).status,200);
assert.equal((await api('/api/teacher/redeem','POST',{code:invite.data.code},'teacher-c')).status,409);

// The owner view combines all three boards for the requested student only.
for(const id of ['student-a','student-b']){
  assert.equal((await api('/api/me','PUT',{name:id,class:'SS3',subjects:['English']},id)).status,200);
}
assert.equal((await api('/api/school/submit','POST',{board:'WAEC',subject:'Biology',answers:Array(8).fill(null)},'student-b')).status,200);
const recordA=await api('/api/admin/student?id=student-a','GET',undefined,owner);
const recordB=await api('/api/admin/student?id=student-b','GET',undefined,owner);
assert.equal(recordA.status,200);
assert.equal(recordB.status,200);
assert.deepEqual(recordA.data.attempts.map(x=>x.board).sort(),['JAMB','NECO','WAEC']);
assert.ok(recordA.data.attempts.every(x=>x.score===100));
assert.deepEqual(recordB.data.attempts.map(x=>[x.board,x.score]),[['WAEC',0]]);
console.log('PASS: catalogue, annual change lock, history preservation, score validation, multi-board records, private drafts, auth guard');
