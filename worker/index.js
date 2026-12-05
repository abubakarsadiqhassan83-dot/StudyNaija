// StudyNaija server. Visitor identity is supplied by Sites' trusted gateway.
// No passwords or identity tokens are handled in application code.
const MAX_BODY = 15000;
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
const authenticatedId = request => request.headers.get('oai-authenticated-user-id');
// Site visitor IDs are scoped to the Site and are not the workspace sharing IDs.
// Both identity headers are supplied by the trusted Sites gateway, not by app UI.
const isOwner = (request, env) => {
  const id = authenticatedId(request);
  if (!id) return false;
  if (env.LOCAL_ACCOUNTS) return id === env.LOCAL_OWNER_ID;
  return Boolean(env.OWNER_EMAIL) &&
    request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase() === env.OWNER_EMAIL;
};
const adminAccessPage = signedIn => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>StudyNaija · Owner access</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#f2f9f5;color:#17352e;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;box-sizing:border-box}.panel{max-width:440px;background:#fff;padding:35px;border-radius:22px;box-shadow:0 16px 45px #123a2220}h1{font-size:28px;margin:0 0 10px}p{color:#536861}a{display:inline-block;padding:12px 18px;border-radius:10px;background:#087559;color:#fff;text-decoration:none;font-weight:700}small{display:block;margin-top:20px;color:#61756c}</style></head><body><main class="panel"><h1>StudyNaija Owner Portal</h1><p>${signedIn?'This account does not have owner access. Sign out and use the account assigned as the StudyNaija owner.':'Please sign in with the StudyNaija owner account to continue to the administration dashboard.'}</p><a href="${signedIn?'/signout-with-chatgpt?return_to=%2Fadmin':'/signin-with-chatgpt?return_to=%2Fadmin'}">${signedIn?'Switch account':'Sign in as owner'}</a><small>Your admin dashboard and teacher invitations are protected.</small></main></body></html>`;
async function sha256(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

const OWNER_SECTIONS = ['students', 'teachers', 'content', 'subscriptions', 'settings', 'support', 'question-bank'];
export function ownerPagePath(path) {
  const normalized=path.replace(/\/$/,'');
  return normalized==='/admin'||OWNER_SECTIONS.some(section=>normalized==='/admin/'+section)
    ? normalized : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (ownerPagePath(url.pathname)) {
      if (!isOwner(request, env)) return new Response(adminAccessPage(Boolean(authenticatedId(request))), {status:authenticatedId(request)?403:200,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
      return new Response(SITE_HTML.replace('</head>', '<script>window.STUDYNAIJA_ADMIN_ENTRY=true;</script></head>'), {headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
    }
    if (!url.pathname.startsWith('/api/')) {
      if (url.pathname === '/' || url.pathname === '/index.html') {
        return new Response(SITE_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
      }
      return new Response('Not found', { status: 404 });
    }
    if (!env.DB) return json({ error: 'Database not configured' }, 503);
    const userId = authenticatedId(request);
    if (!userId) return json({ error: 'Sign in required', signInPath: '/signin-with-chatgpt?return_to=%2F' }, 401);

    try {
      if (url.pathname === '/api/admin/status' && request.method === 'GET') {
        const teacher = await env.DB.prepare('SELECT teacher_name AS name, subject FROM teacher_memberships WHERE user_id=?').bind(userId).first();
        return json({owner:isOwner(request, env),teacher:teacher||null});
      }
      if (url.pathname.startsWith('/api/admin/')) {
        if (!isOwner(request, env)) return json({error:'Owner access required'},403);
        if (url.pathname === '/api/admin/overview' && request.method === 'GET') {
          const profiles=await env.DB.prepare('SELECT COUNT(*) AS total FROM student_profiles').bind().first();
          const jamb=await env.DB.prepare(`SELECT COUNT(*) AS total,
            COUNT(CASE WHEN created_at >= datetime('now','-7 days') THEN 1 END) AS recent
            FROM jamb_mock_attempts`).bind().first();
          const school=await env.DB.prepare(`SELECT board, COUNT(*) AS total,
            COUNT(CASE WHEN created_at >= datetime('now','-7 days') THEN 1 END) AS recent
            FROM school_practice_attempts GROUP BY board`).bind().all();
          const exams=['WAEC','NECO'].map(board=>school.results.find(row=>row.board===board)||{board,total:0,recent:0});
          exams.unshift({board:'JAMB',...jamb});
          const teachers=await env.DB.prepare('SELECT COUNT(*) AS total FROM teacher_memberships').bind().first();
          const pending=await env.DB.prepare(`SELECT COUNT(*) AS total FROM teacher_invitations
            WHERE created_by=? AND accepted_at IS NULL AND revoked_at IS NULL AND datetime(expires_at)>datetime('now')`).bind(userId).first();
          return json({
            students:profiles.total,jambAttempts:jamb.total,schoolAttempts:exams[1].total+exams[2].total,
            teachers:teachers.total,pendingInvitations:pending.total,exams,paymentsEnabled:false
          });
        }
        if(url.pathname==='/api/admin/jamb-presets'&&env.LOCAL_ACCOUNTS){
          if(request.method==='GET')return json(await jambPresets(env));
          if(request.method==='PUT'){
            const {quickMinutes,mockMinutes,target}=await parseBody(request,1000);
            const minutes=value=>Number.isInteger(value)&&value>=5&&value<=120;
            if(!minutes(quickMinutes)||!minutes(mockMinutes)||(target!==null&&(!Number.isInteger(target)||target<1||target>400))){
              return json({error:'Enter timers of 5–120 minutes and an optional target from 1 to 400.'},400);
            }
            await env.DB.prepare(`INSERT INTO jamb_presets VALUES(1,?,?,?) ON CONFLICT(id)
              DO UPDATE SET quick_minutes=excluded.quick_minutes,mock_minutes=excluded.mock_minutes,target=excluded.target`)
              .bind(quickMinutes,mockMinutes,target).run();
            return json({quickMinutes,mockMinutes,target});
          }
        }
        if(url.pathname==='/api/admin/question-reports'){
          if(request.method==='GET'){
            const rows=await env.DB.prepare(`SELECT question_id AS id,subject,question,COUNT(*) AS reports,
              group_concat(DISTINCT reason) AS reasons FROM jamb_question_reports WHERE resolved=0
              GROUP BY question_id,subject,question ORDER BY reports DESC,question_id LIMIT 100`).bind().all();
            return json({reports:rows.results});
          }
          if(request.method==='PATCH'){
            const {id}=await parseBody(request);
            if(typeof id!=='string'||!id||id.length>100)return json({error:'Invalid question ID.'},400);
            await env.DB.prepare('UPDATE jamb_question_reports SET resolved=1 WHERE question_id=? AND resolved=0').bind(id).run();
            return json({ok:true});
          }
        }
        if(url.pathname==='/api/admin/questions'&&request.method==='GET'){
          const {searchParams:filters}=url;
          const term=(filters.get('q')||'').trim().slice(0,150);
          const board=filters.get('board'),subject=filters.get('subject'),status=filters.get('status')||'all';
          const before=filters.get('before');
          if((board&&!['JAMB','WAEC','NECO'].includes(board))||(subject&&!Object.hasOwn(BANK,subject)&&!JAMB_SUBJECTS_2026.includes(subject))||
            !['all','active','archived'].includes(status)||
            (before!==null&&(!/^\d+$/.test(before)||!Number.isSafeInteger(Number(before))||Number(before)<1)))
            return json({error:'Choose valid search filters.'},400);
          const conditions=[], values=[];
          if(board){conditions.push('board=?');values.push(board)}
          if(subject){conditions.push('subject=?');values.push(subject)}
          if(status!=='all')conditions.push(status==='active'?'archived_at IS NULL':'archived_at IS NOT NULL');
          if(before!==null){conditions.push('id<?');values.push(Number(before))}
          if(/^#\d+$/.test(term)){conditions.push('id=?');values.push(Number(term.slice(1)))}
          else if(term){conditions.push('instr(lower(question),lower(?))>0');values.push(term)}
          const where=conditions.length?' WHERE '+conditions.join(' AND '):'';
          const rows=await env.DB.prepare(`SELECT id,board,subject,question,options_json AS choices,
            correct_index AS correct,explanation,archived_at AS archivedAt
            FROM owner_practice_questions${where} ORDER BY id DESC LIMIT 26`).bind(...values).all();
          const questions=rows.results.slice(0,25);
          return json({questions:questions.map(row=>({...row,choices:JSON.parse(row.choices)})),
            next:rows.results.length>25?questions.at(-1).id:null});
        }
        if(url.pathname==='/api/admin/questions/status'&&request.method==='PATCH'){
          const {id,archived}=await parseBody(request);
          if(!Number.isSafeInteger(id)||id<1||typeof archived!=='boolean')
            return json({error:'Choose a question and an action.'},400);
          const changed=await env.DB.prepare('UPDATE owner_practice_questions SET archived_at=? WHERE id=?')
            .bind(archived?Date.now():null,id).run();
          return changed.meta.changes?json({ok:true}):json({error:'Question not found.'},404);
        }
        if (['/api/admin/questions','/api/admin/questions/bulk'].includes(url.pathname) && request.method === 'POST') {
          const bulk=url.pathname.endsWith('/bulk');
          const body=await parseBody(request,bulk?4000000:MAX_BODY);
          const rows=bulk?body.questions:[body];
          if(!Array.isArray(rows)||rows.length<1||rows.length>(bulk?500:1))
            return json({error:'Enter between 1 and 500 questions.'},400);
          const records=[],errors=[],seen=new Set();
          for(const [index,row] of rows.entries()){
            try{
              const record=questionValues(bulk?{...row,board:body.board,subject:body.subject}:row);
              const key=record[2].toLowerCase();
              if(seen.has(key))throw Error('Duplicates another question in this file.');
              seen.add(key);
              records.push(record);
            }catch(error){errors.push('Row '+(index+1)+': '+error.message)}
          }
          if(errors.length)return json({error:bulk?errors.slice(0,10).join(' ')+(errors.length>10?' Additional rows also need changes.':''):errors[0].replace(/^Row 1: /,'')},400);
          const data=JSON.stringify(records);
          const existing=`SELECT batch.key+1 AS row FROM json_each(?) batch
            JOIN owner_practice_questions q ON q.board=json_extract(batch.value,'$[0]')
            AND q.subject=json_extract(batch.value,'$[1]')
            AND lower(trim(q.question))=lower(json_extract(batch.value,'$[2]'))`;
          const result=await env.DB.prepare(`INSERT INTO owner_practice_questions(board,subject,question,options_json,correct_index,explanation)
            SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),
              json_extract(value,'$[3]'),json_extract(value,'$[4]'),json_extract(value,'$[5]')
            FROM json_each(?)
            WHERE NOT EXISTS (${existing})`).bind(data,data).run();
          if(!result.meta.changes){
            const duplicates=await env.DB.prepare(existing+' GROUP BY batch.key ORDER BY batch.key LIMIT 10').bind(data).all();
            return json({error:bulk?'Already in this exam and subject. Check rows '+duplicates.results.map(item=>item.row).join(', ')+'.':'This question already exists for this exam and subject.'},409);
          }
          return json({ok:true,published:result.meta.changes},201);
        }
        if(url.pathname==='/api/admin/search'&&request.method==='GET'){
          const term=(url.searchParams.get('q')||'').trim().slice(0,100);
          if(!term)return json({students:[],questions:[]});
          const id=/^#?(\d+)$/.exec(term)?.[1];
          const [students,questions]=await Promise.all([
            env.DB.prepare('SELECT user_id AS id,full_name AS name,class_level AS level FROM student_profiles WHERE instr(lower(full_name),lower(?))>0 ORDER BY full_name,user_id LIMIT 8').bind(term).all(),
            env.DB.prepare('SELECT id,question,board,subject FROM owner_practice_questions WHERE id=? OR instr(lower(question),lower(?))>0 ORDER BY (id=?) DESC,id DESC LIMIT 8').bind(id??null,term,id??null).all()
          ]);
          return json({students:students.results,questions:questions.results});
        }
        if (url.pathname === '/api/admin/students' && request.method === 'GET') {
          const rows=await env.DB.prepare(
            'SELECT user_id AS id, full_name AS name, class_level AS level FROM student_profiles ORDER BY updated_at DESC, user_id LIMIT 100'
          ).bind().all();
          return json({students:rows.results});
        }
        if (url.pathname === '/api/admin/student' && request.method === 'GET') {
          const id=url.searchParams.get('id');
          if(!id)return json({error:'Choose a student profile'},400);
          const profile=await env.DB.prepare(
            'SELECT full_name AS name,class_level AS level,subjects_json AS subjects,updated_at AS updatedAt FROM student_profiles WHERE user_id=?'
          ).bind(id).first();
          if(!profile)return json({error:'Student profile not found'},404);
          const history=await env.DB.prepare(`SELECT 'JAMB' AS board,mode AS practice,score,created_at AS date,id
            FROM jamb_mock_attempts WHERE user_id=?
            UNION ALL
            SELECT board,subject AS practice,score,created_at AS date,id
            FROM school_practice_attempts WHERE user_id=?
            ORDER BY date DESC,id DESC,board LIMIT 15`).bind(id,id).all();
          return json({student:{...profile,subjects:JSON.parse(profile.subjects)},attempts:history.results});
        }
        if (url.pathname === '/api/admin/test-passes' && env.LOCAL_ACCOUNTS) {
          const now=Date.now();
          if(request.method==='GET'){
            const rows=await env.DB.prepare(`SELECT p.student_id AS studentId,s.full_name AS name,
              p.issued_at AS issuedAt,p.expires_at AS expiresAt,p.revoked_at AS revokedAt
              FROM local_test_passes p JOIN student_profiles s ON s.user_id=p.student_id
              ORDER BY p.issued_at DESC,p.student_id LIMIT 100`).bind().all();
            return json({passes:rows.results.map(pass=>({...pass,status:pass.revokedAt?'Revoked':pass.expiresAt<=now?'Expired':'Active'}))});
          }
          if(request.method==='POST'){
            const {studentId}=await parseBody(request);
            if(typeof studentId!=='string'||!studentId)return json({error:'Select a student'},400);
            const student=await env.DB.prepare('SELECT user_id FROM student_profiles WHERE user_id=?').bind(studentId).first();
            if(!student)return json({error:'Student profile not found'},404);
            const change=await env.DB.prepare(`INSERT INTO local_test_passes(student_id,issued_at,expires_at)
              VALUES(?,?,?) ON CONFLICT(student_id) DO UPDATE SET issued_at=excluded.issued_at,
              expires_at=excluded.expires_at, revoked_at=NULL
              WHERE local_test_passes.expires_at<=? OR local_test_passes.revoked_at IS NOT NULL`)
              .bind(studentId,now,now+86400000,now).run();
            return change.meta.changes?json({ok:true},201):json({error:'This student already has an active test pass'},409);
          }
          if(request.method==='DELETE'){
            const {studentId,issuedAt}=await parseBody(request);
            if(typeof studentId!=='string'||!Number.isSafeInteger(issuedAt))return json({error:'Select a test pass'},400);
            const change=await env.DB.prepare(`UPDATE local_test_passes SET revoked_at=?
              WHERE student_id=? AND issued_at=? AND revoked_at IS NULL AND expires_at>?`)
              .bind(now,studentId,issuedAt,now).run();
            return change.meta.changes?json({ok:true}):json({error:'This test pass is no longer active'},409);
          }
        }
        if(url.pathname==='/api/admin/teachers'&&request.method==='GET'){
          const rows=await env.DB.prepare(`SELECT teacher_name AS name,subject FROM teacher_memberships
            ORDER BY joined_at DESC,user_id LIMIT 100`).bind().all();
          return json({teachers:rows.results});
        }
        if(url.pathname==='/api/admin/teacher-requests' && request.method==='GET'){
          const rows=await env.DB.prepare(`SELECT r.id,r.teacher_name AS teacher,r.subject,r.status,p.full_name AS student
            FROM teacher_requests r JOIN student_profiles p ON p.user_id=r.student_id
            ORDER BY CASE r.status WHEN 'Pending' THEN 0 ELSE 1 END,r.id DESC LIMIT 100`).bind().all();
          return json({requests:rows.results});
        }
        if(url.pathname==='/api/admin/teacher-requests' && request.method==='PATCH'){
          const body=await parseBody(request);
          if(!Number.isSafeInteger(body.id))return json({error:'Choose a request.'},400);
          const changed=await env.DB.prepare("UPDATE teacher_requests SET status='Reviewed' WHERE id=? AND status='Pending'").bind(body.id).run();
          return changed.meta.changes?json({ok:true}):json({error:'Request is no longer pending.'},409);
        }
        if (url.pathname === '/api/admin/invitations' && request.method === 'GET') {
          const rows=await env.DB.prepare('SELECT id,teacher_name AS name,email,subject,created_at AS createdAt,expires_at AS expiresAt,accepted_at AS acceptedAt,revoked_at AS revokedAt FROM teacher_invitations WHERE created_by=? ORDER BY id DESC LIMIT 100').bind(userId).all();
          return json({invitations:rows.results});
        }
        if (url.pathname === '/api/admin/invitations' && request.method === 'POST') {
          const body=await parseBody(request);
          const name=typeof body.name==='string'?body.name.trim():'';
          const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
          const subject=typeof body.subject==='string'?body.subject.trim():'';
          if(!name||name.length>80||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!subject||subject.length>80)return json({error:'Enter a valid name, email and subject.'},400);
          const token=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
          const hash=await sha256(token);
          const expires=new Date(Date.now()+7*24*60*60*1000).toISOString();
          await env.DB.prepare('INSERT INTO teacher_invitations(token_hash,teacher_name,email,subject,created_by,expires_at) VALUES(?,?,?,?,?,?)').bind(hash,name,email,subject,userId,expires).run();
          return json({ok:true,code:token,expiresAt:expires,note:'Copy this code now. It cannot be retrieved again.'},201);
        }
        const revoke=url.pathname.match(/^\/api\/admin\/invitations\/(\d+)\/revoke$/);
        if(revoke&&request.method==='POST'){
          const invite=await env.DB.prepare('SELECT accepted_at FROM teacher_invitations WHERE id=? AND created_by=?').bind(Number(revoke[1]),userId).first();
          if(!invite)return json({error:'Invitation not found'},404);
          if(invite.accepted_at)return json({error:'An accepted invitation cannot be revoked here. Manage membership separately.'},409);
          await env.DB.prepare('UPDATE teacher_invitations SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND created_by=? AND revoked_at IS NULL').bind(Number(revoke[1]),userId).run();
          return json({ok:true});
        }
        return json({error:'Not found'},404);
      }
      if (url.pathname === '/api/teacher/redeem' && request.method === 'POST') {
        const body=await parseBody(request);
        if(typeof body.code!=='string'||!/^[a-f0-9]{48}$/.test(body.code))return json({error:'Invalid invitation code'},400);
        const invitation=await env.DB.prepare('SELECT id,teacher_name,email,subject,accepted_by,revoked_at,expires_at FROM teacher_invitations WHERE token_hash=?').bind(await sha256(body.code)).first();
        if(!invitation||invitation.revoked_at||Date.parse(invitation.expires_at)<=Date.now()||invitation.accepted_by)return json({error:'Invitation unavailable or expired'},409);
        if(env.LOCAL_ACCOUNTS&&request.headers.get('oai-authenticated-user-email')!==invitation.email)
          return json({error:'Sign in using the email address that was invited.'},403);
        const existing=await env.DB.prepare('SELECT user_id FROM teacher_memberships WHERE user_id=?').bind(userId).first();
        if(existing)return json({error:'This account is already a teacher'},409);
        const applied=await env.DB.prepare('UPDATE teacher_invitations SET accepted_by=?, accepted_at=CURRENT_TIMESTAMP WHERE id=? AND accepted_by IS NULL AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP').bind(userId,invitation.id).run();
        if(!applied.meta?.changes)return json({error:'Invitation already used or expired'},409);
        await env.DB.prepare('INSERT INTO teacher_memberships(user_id,invitation_id,teacher_name,email,subject) VALUES(?,?,?,?,?)').bind(userId,invitation.id,invitation.teacher_name,invitation.email,invitation.subject).run();
        return json({ok:true,name:invitation.teacher_name,subject:invitation.subject});
      }
      if(url.pathname==='/api/teacher-requests' && request.method==='POST'){
        const profile=await env.DB.prepare('SELECT user_id FROM student_profiles WHERE user_id=?').bind(userId).first();
        if(!profile)return json({error:'A student profile is required.'},403);
        const body=await parseBody(request);
        const teacher=typeof body.teacher==='string'?body.teacher.trim():'';
        const subject=typeof body.subject==='string'?body.subject.trim():'';
        if(!teacher||teacher.length>80||!subject||subject.length>80)return json({error:'Enter the teacher’s name and subject.'},400);
        const change=await env.DB.prepare(`INSERT INTO teacher_requests(student_id,teacher_name,subject)
          SELECT ?,?,? WHERE (SELECT COUNT(*) FROM teacher_requests WHERE student_id=? AND status='Pending')<5
          ON CONFLICT DO NOTHING`).bind(userId,teacher,subject,userId).run();
        return change.meta.changes?json({ok:true},201):json({error:'This request already exists or you have five pending requests.'},409);
      }
      if(url.pathname==='/api/classrooms' && request.method==='GET'){
        const now=Date.now();
        const teacher=await env.DB.prepare('SELECT user_id FROM teacher_memberships WHERE user_id=?').bind(userId).first();
        const rows=await env.DB.prepare(`SELECT c.id,c.title,c.starts_at AS startsAt,c.meeting_url AS meetingUrl,
          t.teacher_name AS teacher,t.subject,
          CASE WHEN c.teacher_id=? THEN c.join_code END AS code
          FROM live_classes c JOIN teacher_memberships t ON t.user_id=c.teacher_id
          WHERE c.teacher_id=? OR ((?=0 OR c.school_key=?) AND EXISTS (
            SELECT 1 FROM live_class_members m WHERE m.class_id=c.id AND m.student_id=?
          )) ORDER BY (c.starts_at>?) DESC, CASE WHEN c.starts_at>? THEN c.starts_at END ASC,c.starts_at DESC,c.id DESC LIMIT 100`).bind(userId,userId,env.LOCAL_ACCOUNTS?1:0,env.SCHOOL_KEY||null,userId,now,now).all();
        return json({canTeach:Boolean(teacher),classes:rows.results});
      }
      if(url.pathname==='/api/classrooms' && request.method==='POST'){
        const teacher=await env.DB.prepare('SELECT user_id FROM teacher_memberships WHERE user_id=?').bind(userId).first();
        if(!teacher)return json({error:'Activate your teaching profile before creating a class.'},403);
        if(env.LOCAL_ACCOUNTS&&!env.SCHOOL_KEY)return json({error:'Your account needs a school name, city and state to create a class.'},403);
        const body=await parseBody(request);
        const title=typeof body.title==='string'?body.title.trim():'';
        const meetingUrl=liveMeetingUrl(body.meetingUrl), startsAt=body.startsAt;
        if(!title||title.length>100||!meetingUrl||!Number.isSafeInteger(startsAt)||startsAt<=Date.now()||startsAt>Date.now()+366*86400000)
          return json({error:'Enter a title, a future start time within one year, and a supported meeting link.'},400);
        const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),byte=>byte.toString(16).padStart(2,'0')).join('');
        await env.DB.prepare('INSERT INTO live_classes(teacher_id,title,join_code,meeting_url,starts_at,school_key) VALUES(?,?,?,?,?,?)')
          .bind(userId,title,code,meetingUrl,startsAt,env.SCHOOL_KEY||null).run();
        return json({ok:true},201);
      }
      if(url.pathname==='/api/classrooms/join' && request.method==='POST'){
        const body=await parseBody(request);
        const code=typeof body.code==='string'?body.code.trim().toLowerCase():'';
        if(!/^[a-f0-9]{16}$/.test(code))return json({error:'Enter a valid class code.'},400);
        const room=await env.DB.prepare('SELECT id,teacher_id,school_key FROM live_classes WHERE join_code=?').bind(code).first();
        if(!room)return json({error:'Class code not found.'},404);
        if(room.teacher_id!==userId){
          if(env.LOCAL_ACCOUNTS&&(!env.SCHOOL_KEY||room.school_key!==env.SCHOOL_KEY))
            return json({error:'This code can only be used by students registered at the school for this class.'},403);
          await env.DB.prepare('INSERT INTO live_class_members(class_id,student_id) VALUES(?,?) ON CONFLICT DO NOTHING')
            .bind(room.id,userId).run();
        }
        return json({ok:true});
      }
      if (url.pathname === '/api/me' && request.method === 'GET') {
        const profile = await env.DB.prepare('SELECT full_name, class_level, subjects_json, updated_at FROM student_profiles WHERE user_id = ?').bind(userId).first();
        const attempts = await env.DB.prepare('SELECT subject, score, correct_count AS correct, question_count AS total, created_at AS "when" FROM cbt_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 100').bind(userId).all();
        return json({ profile: profile ? { name: profile.full_name, class: profile.class_level, subjects: JSON.parse(profile.subjects_json) } : null, attempts: attempts.results });
      }
      if (url.pathname === '/api/me' && request.method === 'PUT') {
        const body = await parseBody(request);
        if (typeof body.name !== 'string' || body.name.trim().length < 1 || body.name.length > 80) return json({ error: 'Enter a name up to 80 characters.' }, 400);
        const options=env.PROFILE_OPTIONS;
        const allowedClasses = options?.classes || ['SS1', 'SS2', 'SS3', 'JAMB candidate', 'WAEC candidate'];
        const allowedSubjects = options?.subjectNames || ['English', 'Government', 'Literature', 'Islamic Studies'];
        if (!allowedClasses.includes(body.class) || !Array.isArray(body.subjects) || body.subjects.length > (options?9:4) || (options&&(!body.subjects.length||new Set(body.subjects).size!==body.subjects.length)) || body.subjects.some(s => !allowedSubjects.includes(s))) return json({ error: 'Invalid class or subjects' }, 400);
        await env.DB.prepare('INSERT INTO student_profiles(user_id, full_name, class_level, subjects_json, updated_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name, class_level=excluded.class_level, subjects_json=excluded.subjects_json, updated_at=CURRENT_TIMESTAMP')
          .bind(userId, body.name.trim(), body.class, JSON.stringify(body.subjects)).run();
        return json({ ok: true });
      }
      if (url.pathname === '/api/attempts' && request.method === 'POST') {
        const body = await parseBody(request);
        const allowed = ['All', 'English', 'Government', 'Literature', 'Islamic Studies'];
        const expected = body.subject === 'All' ? 12 : 3;
        if (!allowed.includes(body.subject) || !Array.isArray(body.answers) || body.answers.length !== expected || body.answers.some(x => x !== null && (!Number.isInteger(x) || x < 0 || x > 3))) return json({ error: 'Invalid practice submission' }, 400);
        // Recompute scores on the server from authoritative answer indices.
        const keys = { Government: [1, 1, 0], English: [1, 2, 1], Literature: [1, 0, 2], 'Islamic Studies': [2, 1, 1] };
        const correctAnswers = body.subject === 'All' ? Object.values(keys).flat() : keys[body.subject];
        const correct = body.answers.filter((ans, i) => ans === correctAnswers[i]).length;
        const score = Math.round(correct / expected * 100);
        await env.DB.prepare('INSERT INTO cbt_attempts(user_id, subject, score, correct_count, question_count) VALUES (?, ?, ?, ?, ?)').bind(userId, body.subject, score, correct, expected).run();
        return json({ ok: true, score, correct, total: expected });
      }
      if (url.pathname === '/api/notes' && request.method === 'GET') {
        const notes = await env.DB.prepare('SELECT topic_id AS topicId, body, updated_at AS updatedAt FROM study_notes WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100').bind(userId).all();
        return json({ notes: notes.results });
      }
      if (url.pathname === '/api/notes' && request.method === 'PUT') {
        const body = await parseBody(request);
        if (typeof body.topicId !== 'string' || !/^[a-z0-9-]{2,60}$/.test(body.topicId) || typeof body.body !== 'string' || body.body.length > 5000) return json({ error: 'Invalid note' }, 400);
        if (!body.body.trim()) {
          await env.DB.prepare('DELETE FROM study_notes WHERE user_id = ? AND topic_id = ?').bind(userId, body.topicId).run();
        } else {
          await env.DB.prepare('INSERT INTO study_notes(user_id, topic_id, body, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(user_id, topic_id) DO UPDATE SET body=excluded.body, updated_at=CURRENT_TIMESTAMP')
            .bind(userId, body.topicId, body.body.trim()).run();
        }
        return json({ ok: true });
      }
      if(url.pathname==='/api/extra-practice'){
        const board=url.searchParams.get('board'),subject=url.searchParams.get('subject');
        if(!['JAMB','WAEC','NECO'].includes(board))return json({error:'Invalid exam'},400);
        if(request.method==='GET'&&!subject){
          const rows=await env.DB.prepare('SELECT subject,COUNT(*) AS count FROM owner_practice_questions WHERE board=? AND archived_at IS NULL GROUP BY subject ORDER BY subject').bind(board).all();
          return json({subjects:rows.results});
        }
        if(request.method==='GET'){
          const rows=await env.DB.prepare('SELECT id,question,options_json AS options FROM owner_practice_questions WHERE board=? AND subject=? AND archived_at IS NULL ORDER BY id DESC LIMIT 8').bind(board,subject).all();
          return json({questions:rows.results.map(row=>({...row,options:JSON.parse(row.options)}))});
        }
        if(request.method==='POST'){
          const {items}=await parseBody(request)||{};
          if(!Array.isArray(items)||!items.length||items.length>8||
            items.some(item=>!Number.isSafeInteger(item?.id)||!(item.answer===null||Number.isInteger(item.answer)&&item.answer>=0&&item.answer<4))||
            new Set(items.map(item=>item.id)).size!==items.length)return json({error:'Invalid answers'},400);
          const placeholders=items.map(()=>'?').join(',');
          const rows=await env.DB.prepare('SELECT id,question,options_json,correct_index,explanation FROM owner_practice_questions WHERE board=? AND subject=? AND id IN ('+placeholders+')')
            .bind(board,subject,...items.map(item=>item.id)).all();
          if(rows.results.length!==items.length)return json({error:'Questions unavailable'},400);
          const lookup=new Map(rows.results.map(row=>[row.id,row]));
          const review=items.map(item=>{
            const row=lookup.get(item.id);
            return {question:row.question,options:JSON.parse(row.options_json),correctAnswer:row.correct_index,yourAnswer:item.answer,explanation:row.explanation};
          });
          const correct=review.filter(item=>item.correctAnswer===item.yourAnswer).length;
          if(env.PRACTICE_LIMITS&&!await claimPractice(env.DB,userId,board)){
            return json({error:'You have used today’s free '+board+' practice. It resets at midnight Nigeria time.'},429);
          }
          return json({board,subject,score:Math.round(correct/items.length*100),correct,total:items.length,review});
        }
      }
      if (url.pathname === '/api/jamb/bank' && request.method === 'GET') {
        return json({ subjects: PUBLIC_BANK, catalogue: JAMB_SUBJECTS_2026, explanation: 'Original JAMB-style practice questions; not official past papers.' });
      }
      if (url.pathname === '/api/jamb/combination' && request.method === 'GET') {
        const year=Number(url.searchParams.get('year'));
        if(!validExamYear(year))return json({error:'Invalid examination year'},400);
        const found=await env.DB.prepare('SELECT subjects_json, changes_used FROM jamb_combinations WHERE user_id=? AND exam_year=?').bind(userId,year).first();
        return json({year,subjects:found?JSON.parse(found.subjects_json):null,changesUsed:found?.changes_used??0,changesRemaining:found?1-found.changes_used:1});
      }
      if (url.pathname === '/api/jamb/combination' && request.method === 'PUT') {
        const body=await parseBody(request);
        if(!validExamYear(body.year)||!Array.isArray(body.subjects)||body.subjects.length!==4||body.subjects[0]!=='Use of English'||new Set(body.subjects).size!==4||body.subjects.some(s=>!JAMB_SUBJECTS_2026.includes(s)))return json({error:'Choose English and three distinct approved subjects.'},400);
        // Canonical order prevents a reordered selection consuming the annual change.
        const incoming=JSON.stringify(['Use of English',...body.subjects.slice(1).sort()]);
        const previous=await env.DB.prepare('SELECT subjects_json, changes_used FROM jamb_combinations WHERE user_id=? AND exam_year=?').bind(userId,body.year).first();
        if(previous&&JSON.stringify(JSON.parse(previous.subjects_json).sort())===JSON.stringify([...body.subjects].sort()))return json({ok:true,year:body.year,subjects:JSON.parse(previous.subjects_json),changesUsed:previous.changes_used,changesRemaining:1-previous.changes_used});
        const applied=await env.DB.prepare('INSERT INTO jamb_combinations(user_id,exam_year,subjects_json,changes_used) VALUES(?,?,?,0) ON CONFLICT(user_id,exam_year) DO UPDATE SET subjects_json=excluded.subjects_json, changes_used=jamb_combinations.changes_used+1, updated_at=CURRENT_TIMESTAMP WHERE jamb_combinations.changes_used=0 AND jamb_combinations.subjects_json<>excluded.subjects_json').bind(userId,body.year,incoming).run();
        const record=await env.DB.prepare('SELECT subjects_json,changes_used FROM jamb_combinations WHERE user_id=? AND exam_year=?').bind(userId,body.year).first();
        const unchanged=record?.subjects_json===incoming;
        if(!applied.meta?.changes&&!unchanged)return json({error:'Your one combination change for this examination year has already been used.',subjects:JSON.parse(record.subjects_json),changesRemaining:0},409);
        return json({ok:true,year:body.year,subjects:JSON.parse(record.subjects_json),changesUsed:record.changes_used,changesRemaining:1-record.changes_used});
      }
      if (url.pathname === '/api/jamb/history' && request.method === 'GET') {
        const history=await env.DB.prepare('SELECT id, mode, subjects_json AS subjects, score, total_questions AS total, correct_count AS correct, breakdown_json AS breakdown, exam_year AS examYear, created_at AS date FROM jamb_mock_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 30').bind(userId).all();
        return json({attempts:history.results.map(x=>({...x,subjects:JSON.parse(x.subjects),breakdown:JSON.parse(x.breakdown)}))});
      }
      if(url.pathname==='/api/jamb/review-mistakes'&&['GET','POST'].includes(request.method)){
        const recent=await env.DB.prepare(`WITH recent AS (
          SELECT id,session_result FROM jamb_mock_attempts
          WHERE user_id=? AND session_result IS NOT NULL ORDER BY id DESC LIMIT 30
        ), ranked AS (
          SELECT recent.id AS attempt_id, item.value AS question,
            row_number() OVER (PARTITION BY json_extract(item.value,'$.id') ORDER BY recent.id DESC) AS position
          FROM recent, json_each(recent.session_result,'$.review') item
          WHERE json_type(item.value,'$.yourAnswer')='integer'
        ) SELECT attempt_id,question FROM ranked WHERE position=1
          AND json_extract(question,'$.yourAnswer')<>json_extract(question,'$.correctAnswer')
          AND (json_extract(question,'$.id') NOT LIKE 'uploaded-%' OR EXISTS(
            SELECT 1 FROM owner_practice_questions
            WHERE id=CAST(substr(json_extract(ranked.question,'$.id'),10) AS INTEGER) AND archived_at IS NULL
          )) ORDER BY attempt_id DESC,json_extract(question,'$.id') LIMIT 8`).bind(userId).all();
        const questions=recent.results.map(row=>{
          const item=JSON.parse(row.question);
          return {...item,id:row.attempt_id+':'+item.id};
        });
        if(request.method==='GET')return json({
          questions:questions.map(({id,subject,question,options})=>({id,subject,question,options}))
        });
        const {items}=await parseBody(request);
        if(!Array.isArray(items)||!items.length||items.length>8||new Set(items.map(item=>item?.id)).size!==items.length)
          return json({error:'Invalid review answers.'},400);
        const bank=new Map(questions.map(question=>[question.id,question]));
        if(items.some(item=>!bank.has(item?.id)||!(item.answer===null||Number.isInteger(item.answer)&&item.answer>=0&&item.answer<4)))
          return json({error:'This review set changed. Return to JAMB and reopen Review Mistakes.'},409);
        const review=items.map(item=>({...bank.get(item.id),yourAnswer:item.answer}));
        const correct=review.filter(question=>question.yourAnswer===question.correctAnswer).length;
        return json({board:'JAMB',subject:'Review Mistakes',score:Math.round(correct/items.length*100),correct,total:items.length,review});
      }
      if(url.pathname==='/api/study-pass'&&request.method==='GET'&&env.PRACTICE_LIMITS){
        const now=Date.now(), period=nigeriaPracticeDay(now);
        const rows=await env.DB.prepare("SELECT bucket FROM practice_allowances WHERE user_id=? AND (period=? OR period='welcome')").bind(userId,period).all();
        return json({expiresAt:await activeStudyPass(env.DB,userId,now),used:rows.results.map(row=>row.bucket),jambDate:env.JAMB_COUNTDOWN_DATE||null});
      }
      if(url.pathname==='/api/jamb/question-reports'&&request.method==='POST'){
        const {sessionId,questionId,reason}=await parseBody(request);
        if(typeof sessionId!=='string'||typeof questionId!=='string'||!['Typo','Wrong answer key','Unclear question'].includes(reason)){
          return json({error:'Select a report reason.'},400);
        }
        const session=await env.DB.prepare('SELECT questions_json FROM jamb_mock_sessions WHERE id=? AND user_id=?').bind(sessionId,userId).first();
        const question=session&&JSON.parse(session.questions_json).find(item=>item.id===questionId);
        if(!question)return json({error:'Question not found in your session.'},404);
        await env.DB.prepare('INSERT OR IGNORE INTO jamb_question_reports(session_id,question_id,reason,subject,question) VALUES(?,?,?,?,?)')
          .bind(sessionId,questionId,reason,question.subject,question.question).run();
        return json({ok:true});
      }
      if(url.pathname==='/api/jamb/presets'&&request.method==='GET')return json(await jambPresets(env));
      if(url.pathname==='/api/jamb/mock-sessions'&&request.method==='POST'){
        const {mode,examYear,allowShort}=await parseBody(request);
        if(!['quick','full','utme'].includes(mode)||!validExamYear(examYear))return json({error:'Choose a valid mock and examination year.'},400);
        const combo=await env.DB.prepare('SELECT subjects_json FROM jamb_combinations WHERE user_id=? AND exam_year=?').bind(userId,examYear).first();
        if(!combo)return json({error:'Save your subject combination before starting.'},409);
        const subjects=JSON.parse(combo.subjects_json).map(subject=>jambBankSubject(subject));
        const questions=[], shorter=[];
        for(const subject of subjects){
          const count=mode==='utme'?(subject==='English'?60:40):mode==='quick'?4:8;
          const state=await env.DB.prepare('SELECT MAX(cycle) AS cycle FROM jamb_answered_questions WHERE user_id=? AND subject=?').bind(userId,subject).first();
          const cycle=state?.cycle??0;
          let group=await mockQuestionsForSubject(env.DB,userId,subject,count,cycle);
          if(!group.length)group=await mockQuestionsForSubject(env.DB,userId,subject,count,cycle+1);
          if(!group.length)return json({error:subject+' has no practice questions yet.'},409);
          if(group.length<count)shorter.push({subject,available:group.length});
          questions.push(...group);
        }
        if(mode==='utme'&&shorter.length){
          return json({error:'A full UTME simulation needs 60 Use of English questions and 40 per elective. Not enough unseen questions are available for: '+shorter.map(item=>item.subject+' ('+item.available+')').join(', ')+'.'},409);
        }
        if(shorter.length&&allowShort!==true)return json({shorter,total:questions.length},409);
        if(env.PRACTICE_LIMITS&&!await claimPractice(env.DB,userId,mode==='quick'?'JAMB':'full')){
          return json({error:mode!=='quick'?'Your welcome mock has been used. An active Study Pass is required.':'You have used today’s free JAMB practice. It resets at midnight Nigeria time.'},429);
        }
        const preset=await jambPresets(env);
        const id=crypto.randomUUID(), endAt=Date.now()+(mode==='utme'?120:mode==='quick'?preset.quickMinutes:preset.mockMinutes)*60000;
        const sessionValues=[id,userId,mode,examYear,JSON.stringify(subjects),JSON.stringify(questions)];
        if(env.LOCAL_ACCOUNTS){
          await env.DB.prepare('INSERT INTO jamb_mock_sessions(id,user_id,mode,exam_year,subjects_json,questions_json,practice_target) VALUES(?,?,?,?,?,?,?)')
            .bind(...sessionValues,mode==='utme'?preset.target:null).run();
        }else{
          await env.DB.prepare('INSERT INTO jamb_mock_sessions(id,user_id,mode,exam_year,subjects_json,questions_json) VALUES(?,?,?,?,?,?)')
            .bind(...sessionValues).run();
        }
        return json({id,mode,examYear,subjects,endAt,questions:questions.map(({id,subject,question,options})=>({id,subject,question,options}))},201);
      }
      if(url.pathname==='/api/jamb/mock-sessions/submit'&&request.method==='POST'){
        const {id,answers}=await parseBody(request);
        if(typeof id!=='string'||!answers||typeof answers!=='object'||Array.isArray(answers))return json({error:'Invalid mock submission.'},400);
        const session=await env.DB.prepare('SELECT * FROM jamb_mock_sessions WHERE id=? AND user_id=?').bind(id,userId).first();
        if(!session)return json({error:'Mock session not found.'},404);
        const saved=await env.DB.prepare('SELECT session_result AS result FROM jamb_mock_attempts WHERE session_id=?').bind(id).first();
        if(saved)return json(JSON.parse(saved.result));
        const questions=JSON.parse(session.questions_json), validIds=new Set(questions.map(question=>question.id));
        if(Object.entries(answers).some(([key,value])=>!validIds.has(key)||value!==null&&(!Number.isInteger(value)||value<0||value>3)))
          return json({error:'Invalid answers.'},400);
        const review=questions.map(question=>({...question,yourAnswer:answers[question.id]??null}));
        const subjects=JSON.parse(session.subjects_json);
        const breakdown=Object.fromEntries(subjects.map(subject=>{
          const group=review.filter(question=>question.subject===subject);
          const correct=group.filter(question=>question.yourAnswer===question.correctAnswer).length;
          return [subject,{correct,total:group.length,percent:Math.round(100*correct/group.length)}];
        }));
        const total=review.length,correct=review.filter(question=>question.yourAnswer===question.correctAnswer).length;
        const result={ok:true,total,correct,percent:Math.round(100*correct/total),breakdown,review};
        if(session.mode==='utme'){
          result.practiceScore=Object.values(breakdown).reduce((sum,subject)=>sum+subject.percent,0);
          if(session.practice_target!=null)result.practiceTarget=session.practice_target;
        }
        await env.DB.prepare(`INSERT INTO jamb_mock_attempts(user_id,mode,subjects_json,score,correct_count,total_questions,breakdown_json,exam_year,session_id,session_result)
          VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(session_id) DO NOTHING`)
          .bind(userId,session.mode,session.subjects_json,result.percent,correct,total,JSON.stringify(breakdown),session.exam_year,id,JSON.stringify(result)).run();
        const stored=await env.DB.prepare('SELECT session_result AS result FROM jamb_mock_attempts WHERE session_id=?').bind(id).first();
        return json(JSON.parse(stored.result));
      }
      if (url.pathname === '/api/jamb/submit' && request.method === 'POST') {
        if(env.PRACTICE_LIMITS)return json({error:'Start a timed session before submitting a mock.'},409);
        const body=await parseBody(request);
        const subjects=body.subjects;
        if(body.examYear!==undefined&&!validExamYear(body.examYear))return json({error:'Invalid examination year'},400);
        if(!Array.isArray(subjects)||subjects.length!==4||subjects[0]!=='English'||new Set(subjects).size!==4||subjects.some(s=>!Object.hasOwn(BANK,s))) return json({error:'Select English and three distinct supported subjects.'},400);
        if(!['quick','full'].includes(body.mode)||!body.answers||typeof body.answers!=='object'||Array.isArray(body.answers))return json({error:'Invalid mock submission.'},400);
        const year=body.examYear??(new Date().getUTCFullYear()+1);
        if(!validExamYear(year))return json({error:'Invalid examination year.'},400);
        const combo=await env.DB.prepare('SELECT subjects_json FROM jamb_combinations WHERE user_id=? AND exam_year=?').bind(userId,year).first();
        if(!combo)return json({error:'Save your examination combination before submitting a mock.'},409);
        const registered=JSON.parse(combo.subjects_json).map(s=>jambBankSubject(s));
        if(new Set(registered).size!==4||registered.some(s=>!subjects.includes(s)))return json({error:'Mock subjects must match your saved combination for this year.'},409);
        const maxCount=body.mode==='quick'?4:8;
        const validIds=new Set(subjects.flatMap(s=>Array.from({length:maxCount},(_,i)=>s+'-'+i)));
        if(Object.keys(body.answers).length>validIds.size||Object.entries(body.answers).some(([id,value])=>!validIds.has(id)||value!==null&&(!Number.isInteger(value)||value<0||value>3)))return json({error:'Invalid answers.'},400);
        const scored=gradeMock(subjects,body.mode,body.answers);
        await env.DB.prepare('INSERT INTO jamb_mock_attempts(user_id, mode, subjects_json, score, correct_count, total_questions, breakdown_json, exam_year) VALUES(?,?,?,?,?,?,?,?)').bind(userId,body.mode,JSON.stringify(subjects),scored.percent,scored.correct,scored.total,JSON.stringify(scored.breakdown),year).run();
        return json({ok:true,...scored});
      }
      if(url.pathname==='/api/school/bank'&&request.method==='GET'){
        return json({boards:['WAEC','NECO'],subjects:PUBLIC_BANK,notice:'Original foundational practice, not official WAEC or NECO past questions.'});
      }
      if(url.pathname==='/api/school/submit'&&request.method==='POST'){
        const body=await parseBody(request);
        if(!['WAEC','NECO'].includes(body.board)||!Object.hasOwn(BANK,body.subject)||!Array.isArray(body.answers)||body.answers.length!==8||body.answers.some(x=>x!==null&&(!Number.isInteger(x)||x<0||x>3)))return json({error:'Invalid practice submission'},400);
        let correct=0;
        const review=BANK[body.subject].map(([question,options,key,explanation],i)=>{if(body.answers[i]===key)correct++;return {question,options,yourAnswer:body.answers[i],correctAnswer:key,explanation}});
        const score=Math.round(correct/8*100);
        if(env.PRACTICE_LIMITS&&!await claimPractice(env.DB,userId,body.board)){
          return json({error:'You have used today’s free '+body.board+' practice. It resets at midnight Nigeria time.'},429);
        }
        await env.DB.prepare('INSERT INTO school_practice_attempts(user_id,board,subject,score,correct_count,question_count) VALUES(?,?,?,?,?,?)').bind(userId,body.board,body.subject,score,correct,8).run();
        return json({ok:true,board:body.board,subject:body.subject,score,correct,total:8,review});
      }
      if(url.pathname==='/api/school/history'&&request.method==='GET'){
        const history=await env.DB.prepare('SELECT id,board,subject,score,correct_count AS correct,question_count AS total,created_at AS date FROM school_practice_attempts WHERE user_id=? ORDER BY id DESC LIMIT 40').bind(userId).all();
        return json({attempts:history.results});
      }
      if(url.pathname==='/api/school/essay'&&request.method==='GET'){
        const board=url.searchParams.get('board'),subject=url.searchParams.get('subject');
        if(!['WAEC','NECO'].includes(board)||!Object.hasOwn(BANK,subject))return json({error:'Invalid selection'},400);
        const draft=await env.DB.prepare('SELECT body,updated_at FROM school_essay_drafts WHERE user_id=? AND board=? AND subject=?').bind(userId,board,subject).first();
        return json({draft:draft?.body||'',updatedAt:draft?.updated_at||null});
      }
      if(url.pathname==='/api/school/essay'&&request.method==='PUT'){
        const body=await parseBody(request);
        if(!['WAEC','NECO'].includes(body.board)||!Object.hasOwn(BANK,body.subject)||typeof body.text!=='string'||body.text.length>10000)return json({error:'Invalid essay draft'},400);
        await env.DB.prepare('INSERT INTO school_essay_drafts(user_id,board,subject,body,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id,board,subject) DO UPDATE SET body=excluded.body,updated_at=CURRENT_TIMESTAMP').bind(userId,body.board,body.subject,body.text).run();
        return json({ok:true});
      }
      return json({ error: 'Not found' }, 404);
    } catch (err) {
      if (err instanceof SyntaxError) return json({ error: 'Invalid request' }, 400);
      return json({ error: 'Unable to complete request' }, 500);
    }
  }
};

async function jambPresets(env){
  const saved=env.LOCAL_ACCOUNTS&&await env.DB.prepare('SELECT quick_minutes AS quickMinutes,mock_minutes AS mockMinutes,target FROM jamb_presets WHERE id=1').bind().first();
  return saved||{quickMinutes:15,mockMinutes:35,target:null};
}

function nigeriaPracticeDay(now){
  return new Date(now+3600000).toISOString().slice(0,10);
}

async function activeStudyPass(db,userId,now){
  const pass=await db.prepare('SELECT expires_at FROM local_test_passes WHERE student_id=? AND revoked_at IS NULL AND expires_at>?').bind(userId,now).first();
  return pass?.expires_at||null;
}

async function claimPractice(db,userId,bucket){
  const now=Date.now();
  if(await activeStudyPass(db,userId,now))return true;
  const period=bucket==='full'?'welcome':nigeriaPracticeDay(now);
  const claim=await db.prepare('INSERT OR IGNORE INTO practice_allowances(user_id,bucket,period) VALUES(?,?,?)').bind(userId,bucket,period).run();
  return claim.meta.changes===1;
}

async function mockQuestionsForSubject(db,userId,subject,count,cycle){
  const uploaded=await db.prepare(`SELECT q.id,q.question,q.options_json,q.correct_index,q.explanation FROM owner_practice_questions q
    WHERE q.board='JAMB' AND q.subject=? AND q.archived_at IS NULL AND NOT EXISTS (
      SELECT 1 FROM jamb_answered_questions a WHERE a.user_id=? AND a.subject=q.subject
      AND a.question_id='uploaded-'||q.id AND a.cycle>=?
    ) ORDER BY q.id DESC LIMIT ?`).bind(subject,userId,cycle,count).all();
  const group=uploaded.results.map(row=>({
    id:'uploaded-'+row.id,subject,cycle,question:row.question,options:JSON.parse(row.options_json),
    correctAnswer:row.correct_index,explanation:row.explanation
  }));
  if(group.length>=count)return group;
  const builtIn=BANK[subject]||[];
  if(!builtIn.length)return group;
  const ids=builtIn.map((_,index)=>subject+'-'+index);
  const used=await db.prepare('SELECT question_id AS id FROM jamb_answered_questions WHERE user_id=? AND subject=? AND cycle>=? AND question_id IN ('+ids.map(()=>'?').join(',')+')')
    .bind(userId,subject,cycle,...ids).all();
  const answered=new Set(used.results.map(row=>row.id));
  for(const [index,[question,options,correctAnswer,explanation]] of builtIn.entries()){
    if(group.length>=count)break;
    if(!answered.has(ids[index]))group.push({id:ids[index],subject,cycle,question,options,correctAnswer,explanation});
  }
  return group;
}

function liveMeetingUrl(value){
  if(typeof value!=='string'||value.length>1800)return null;
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
    const host=url.hostname, path=url.pathname;
    const google=host==='meet.google.com'&&/^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/.test(path);
    const zoom=(host==='zoom.us'||host.endsWith('.zoom.us'))&&/^\/j\/\d+\/?$/.test(path);
    const teams=host==='teams.microsoft.com'&&path.startsWith('/l/meetup-join/');
    return google||zoom||teams?url.href:null;
  }catch{return null}
}

function jambBankSubject(subject){
  return subject==='Use of English'?'English':subject==='Literature in English'?'Literature':subject;
}

function questionValues(body){
  const {board,options,correct}=body||{};
  const subject=board==='JAMB'?jambBankSubject(body?.subject):body?.subject;
  const question=typeof body?.question==='string'?body.question.trim():'';
  const explanation=typeof body?.explanation==='string'?body.explanation.trim():'';
  const choices=Array.isArray(options)?options.map(option=>typeof option==='string'?option.trim():''):[];
  if(!['JAMB','WAEC','NECO'].includes(board)||typeof subject!=='string'||!(Object.hasOwn(BANK,subject)||(board==='JAMB'&&JAMB_SUBJECTS_2026.includes(subject))))
    throw Error('Choose a valid exam and subject.');
  if(!question||question.length>1000)throw Error('Enter a question of up to 1,000 characters.');
  if(choices.length!==4||choices.some(option=>!option||option.length>250)||new Set(choices.map(option=>option.toLowerCase())).size!==4)
    throw Error('Enter four distinct choices of up to 250 characters each.');
  if(!Number.isInteger(correct)||correct<0||correct>3)throw Error('Choose a correct answer from A to D.');
  if(!explanation||explanation.length>1500)throw Error('Enter an explanation of up to 1,500 characters.');
  return [board,subject,question,JSON.stringify(choices),correct,explanation];
}

async function parseBody(request,limit=MAX_BODY) {
  const raw = await request.text();
  if (raw.length > limit) throw new SyntaxError('Too large');
  const body = JSON.parse(raw);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SyntaxError('Invalid');
  return body;
}
function validExamYear(year){const current=new Date().getUTCFullYear();return Number.isInteger(year)&&year>=current-1&&year<=current+3}
