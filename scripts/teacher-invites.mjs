import {randomBytes} from 'node:crypto';
import {sessionHash} from './auth-core.mjs';

const day=86400000, inviteFormat=/^[a-f0-9]{48}$/;
export function teacherInvites({db,schoolFor,json,sendCode,canDeliver,domainAllowed}){
  return async function handle(path,user,body){
    if(!user)return json(401,{error:'Log in to continue.'});
    const school=schoolFor(user);
    if(!school)return json(403,{error:'Your account needs a school name, city and state.'});
    const now=Date.now();
    if(path==='/auth/teacher-invite/create'){
      if(user.role!=='student')return json(403,{error:'A student account is required.'});
      const token=randomBytes(24).toString('hex');
      const result=db.prepare(`INSERT INTO student_teacher_links(token_hash,student_id,school_key,expires_at)
        SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM student_teacher_links
        WHERE student_id=? AND expires_at>? AND used_at IS NULL)<5`)
        .run(sessionHash(token),user.id,school,now+7*day,user.id,now);
      return result.changes?json(201,{token}):json(429,{error:'You already have five active invitation links.'});
    }
    if(typeof body?.invite!=='string'||!inviteFormat.test(body.invite))return json(400,{error:'This invitation link is invalid.'});
    const hash=sessionHash(body.invite);
    const invite=db.prepare('SELECT * FROM student_teacher_links WHERE token_hash=? AND used_at IS NULL AND expires_at>?').get(hash,now);
    if(!invite)return json(404,{error:'This invitation has expired or was already used.'});
    if(invite.student_id===user.id||user.role==='owner'||invite.school_key!==school)
      return json(403,{error:'Use a separate account with the same school, city and state as the student.'});
    if(!domainAllowed(user.email))return json(403,{error:'Use a staff email from a domain enabled for teacher verification.'});
    if(path==='/auth/teacher-invite/send'){
      if(!canDeliver())return json(503,{error:'Verification email is not configured on this copy of StudyNaija.'});
      const subject=typeof body.subject==='string'?body.subject.trim():'';
      if(!subject||subject.length>80)return json(400,{error:'Enter your teaching subject.'});
      const code=randomBytes(16).toString('hex');
      const update=db.prepare(`UPDATE student_teacher_links SET verifier_id=?,subject=?,verification_hash=?,last_sent=?,verification_expires=?
        WHERE token_hash=? AND used_at IS NULL AND (last_sent IS NULL OR last_sent<=?)`)
        .run(user.id,subject,sessionHash(code),now,now+20*60000,hash,now-60000);
      if(!update.changes)return json(429,{error:'Wait one minute before requesting another code.'});
      try{
        await sendCode(user.email,code);
        return json(200,{ok:true});
      }catch{
        db.prepare('UPDATE student_teacher_links SET verification_hash=NULL WHERE token_hash=? AND verification_hash=?').run(hash,sessionHash(code));
        return json(502,{error:'Could not send verification email. Try again in a minute.'});
      }
    }
    const code=typeof body.code==='string'?body.code.trim():'';
    if(!/^[a-f0-9]{32}$/.test(code)||invite.verifier_id!==user.id||invite.verification_hash!==sessionHash(code)||invite.verification_expires<=now)
      return json(400,{error:'The verification code is incorrect or has expired.'});
    if(db.prepare('SELECT 1 FROM teacher_memberships WHERE user_id=?').get(user.id))
      return json(409,{error:'This account already has a teaching profile.'});
    db.exec('BEGIN IMMEDIATE');
    try{
      const consumed=db.prepare(`UPDATE student_teacher_links SET used_at=?,verification_hash=NULL
        WHERE token_hash=? AND used_at IS NULL AND verifier_id=? AND verification_hash=? AND verification_expires>?`)
        .run(now,hash,user.id,sessionHash(code),now);
      if(!consumed.changes){db.exec('ROLLBACK');return json(409,{error:'This code has already been used.'})}
      const row=db.prepare(`INSERT INTO teacher_invitations(token_hash,teacher_name,email,subject,created_by,expires_at,accepted_by,accepted_at)
        VALUES(?,?,?,?,?,?,?,CURRENT_TIMESTAMP)`).run(hash,user.full_name,user.email,invite.subject,invite.student_id,new Date(invite.expires_at).toISOString(),user.id);
      db.prepare('INSERT INTO teacher_memberships(user_id,invitation_id,teacher_name,email,subject) VALUES(?,?,?,?,?)')
        .run(user.id,row.lastInsertRowid,user.full_name,user.email,invite.subject);
      db.exec('COMMIT');
      return json(200,{ok:true});
    }catch{
      db.exec('ROLLBACK');
      return json(409,{error:'Could not activate this teaching profile. Check whether it is already active.'});
    }
  };
}
export async function sendTeacherVerification(email,code){
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',signal:AbortSignal.timeout(10000),
    headers:{authorization:'Bearer '+process.env.STUDYNAIJA_EMAIL_KEY,'content-type':'application/json'},
    body:JSON.stringify({from:process.env.STUDYNAIJA_EMAIL_FROM,to:[email],subject:'Verify your StudyNaija teacher account',
      text:'Enter this code on your StudyNaija teacher verification page: '+code+'\n\nIt expires in 20 minutes. If you did not request it, you can ignore this email.'})
  });
  if(!response.ok)throw Error('Email delivery failed');
}

export function teacherJoinPage({token,user,shell,ownerIssued=false}){
  const query='?teacherInvite='+token;
  if(!user)return shell('Teacher invitation',`<h1>Teacher invitation</h1><p>Sign up with your staff email and your school’s name, city and state. If you already have a StudyNaija account with that email, log in.</p><p><a href="/register${query}">Sign up</a> · <a href="/login${query}">Log in</a></p>`);
  if(ownerIssued)return shell('Teacher invitation',`<h1>Accept your teaching invitation</h1>
    <p>This invitation was sent by the StudyNaija Owner.</p>
    <form id="accept-owner-invite" method="post"><button>Activate teaching profile</button></form>
    <p role="status" id="owner-invite-result"></p>
    <script>
      const form=document.getElementById('accept-owner-invite');
      form.onsubmit=async event=>{
        event.preventDefault();
        const button=form.querySelector('button');
        if(button.disabled)return;
        button.disabled=true;
        try{
          const response=await fetch('/api/teacher/redeem',{method:'POST',headers:{'content-type':'application/json'},
            body:JSON.stringify({code:${JSON.stringify(token)}})});
          const result=await response.json();
          if(!response.ok)throw Error(result.error);
          location.assign('/');
        }catch(error){document.getElementById('owner-invite-result').textContent=error.message}
        finally{button.disabled=false}
      };
    </script>`);
  return shell('Teacher verification',`<h1>Verify your teaching account</h1><p>We’ll send a code to the email address on your signed-in account.</p>
    <form id="teacher-send" method="post"><label>Teaching subject<input name="subject" required maxlength="80"></label><button>Send verification code</button></form>
    <form id="teacher-verify" method="post"><label>Email verification code<input name="code" required pattern="[0-9a-f]{32}" minlength="32" maxlength="32" autocomplete="one-time-code"></label><button>Activate teaching profile</button></form>
    <p id="teacher-verify-status" role="status"></p>
    <script>
      for(const [id,action] of [['teacher-send','send'],['teacher-verify','verify']]){
        const form=document.getElementById(id);
        form.onsubmit=async event=>{
          event.preventDefault();
          const button=form.querySelector('button'), status=document.getElementById('teacher-verify-status');
          if(button.disabled)return;
          button.disabled=true;
          status.textContent='Working…';
          try{
            const body={...Object.fromEntries(new FormData(form)),invite:${JSON.stringify(token)}};
            const response=await fetch('/auth/teacher-invite/'+action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
            const result=await response.json();
            if(!response.ok)throw Error(result.error);
            if(action==='verify'){location.assign('/');return}
            status.textContent='Email sent. Enter the code from your inbox.';
          }catch(error){status.textContent=error.message||'Please try again.'}
          finally{button.disabled=false}
        };
      }
    </script>`);
}
