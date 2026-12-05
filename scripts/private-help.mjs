import {randomBytes} from 'node:crypto';
import {sessionHash,normalizeEmail} from './auth-core.mjs';

const reportReasons={
  inappropriate:'Inappropriate message',
  pressure:'Pressure to share personal information or meet',
  wrong_person:'Someone else used the invitation',
  other:'Another concern'
};

export function helpReports(db){
  return db.prepare(`SELECT id,report_reason AS category,reported_at AS reportedAt,report_reviewed_at AS reviewedAt
    FROM help_questions WHERE reported_at IS NOT NULL
    ORDER BY report_reviewed_at IS NOT NULL, reported_at DESC,id DESC LIMIT 100`).all().map(row=>({
    ...row,category:reportReasons[row.category]
  }));
}

const day=86400000;
export const helpTokenValid=value=>typeof value==='string'&&/^[a-f0-9]{48}$/.test(value);
export function findHelpInvite(db,token){
  return helpTokenValid(token)?db.prepare('SELECT * FROM help_questions WHERE token_hash=?').get(sessionHash(token)):null;
}

function findVerifiedHelpQuestion(db,user,id){
  if(!user||user.role==='owner'||!Number.isSafeInteger(id)||id<1)return null;
  return db.prepare(`SELECT * FROM help_questions WHERE id=? AND helper_id=? AND email=?
    AND verified_at IS NOT NULL AND closed_at IS NULL AND expires_at>?`).get(id,user.id,user.email,Date.now());
}

export function listHelpQuestions(db,user){
  return db.prepare(`SELECT id,title,question,relationship,created_at AS createdAt,closed_at AS closedAt,
    reply,reported_at AS reportedAt FROM help_questions WHERE student_id=? ORDER BY id DESC LIMIT 30`).all(user.id);
}

export async function helpAction({db,user,path,body,json}){
  if(!user)return json(401,{error:'Log in to continue.'});
  const now=Date.now();
  if(path==='/auth/help/create'){
    if(user.role!=='student')return json(403,{error:'A student account is required.'});
    const email=normalizeEmail(body?.email), title=typeof body?.title==='string'?body.title.trim():'',
      question=typeof body?.question==='string'?body.question.trim():'', relationship=body?.relationship;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||email===user.email||
      !['Parent','Guardian','Teacher'].includes(relationship)||!title||title.length>100||!question||question.length>4000)
      return json(400,{error:'Enter a title, your question, and the email of a parent, guardian, or teacher you know.'});
    const token=randomBytes(24).toString('hex');
    const saved=db.prepare(`INSERT INTO help_questions(token_hash,student_id,email,relationship,title,question,created_at,expires_at)
      SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM help_questions WHERE student_id=? AND created_at>?)<5`)
      .run(sessionHash(token),user.id,email,relationship,title,question,now,now+7*day,user.id,now-day);
    return saved.changes?json(201,{token}):json(429,{error:'You can create up to five help invitations per day.'});
  }
  if(path==='/auth/help/review-report'){
    if(user.role!=='owner')return json(403,{error:'Owner access required.'});
    if(!Number.isSafeInteger(body?.id))return json(400,{error:'Choose a report.'});
    const changed=db.prepare('UPDATE help_questions SET report_reviewed_at=? WHERE id=? AND reported_at IS NOT NULL AND report_reviewed_at IS NULL')
      .run(now,body.id).changes;
    return changed?json(200,{ok:true}):json(404,{error:'Pending report not found.'});
  }
  if(path==='/auth/help/report'){
    if(user.role!=='student')return json(403,{error:'A student account is required.'});
    if(!Number.isSafeInteger(body?.id)||typeof body.reason!=='string'||!Object.hasOwn(reportReasons,body.reason))
      return json(400,{error:'Choose a question and a report reason.'});
    const changed=db.prepare(`UPDATE help_questions SET report_reason=?,reported_at=?,closed_at=coalesce(closed_at,?)
      WHERE id=? AND student_id=? AND reported_at IS NULL`).run(body.reason,now,now,body.id,user.id).changes;
    return changed?json(200,{ok:true}):json(404,{error:'Question not found or already reported.'});
  }
  if(path==='/auth/help/close'){
    if(!Number.isSafeInteger(body?.id))return json(400,{error:'Choose a question.'});
    const changed=db.prepare('UPDATE help_questions SET closed_at=? WHERE id=? AND student_id=? AND closed_at IS NULL')
      .run(now,body.id,user.id).changes;
    return changed?json(200,{ok:true}):json(404,{error:'Question not found or already closed.'});
  }
  const invite=path==='/auth/help/reply'&&body?.questionId!==undefined
    ?findVerifiedHelpQuestion(db,user,body.questionId):findHelpInvite(db,body?.token);
  if(!invite||invite.closed_at||invite.expires_at<=now)return json(404,{error:'This question link is closed or expired.'});
  if(user.role==='owner'||invite.email!==user.email||invite.student_id===user.id)
    return json(403,{error:'Sign in using the email address that the student invited.'});
  if(path==='/auth/help/send'){
    if(invite.verified_at)return json(200,{verified:true});
    if(!process.env.STUDYNAIJA_EMAIL_KEY||!process.env.STUDYNAIJA_EMAIL_FROM)
      return json(503,{error:'Verification email is not configured on this copy of StudyNaija.'});
    const code=randomBytes(16).toString('hex'), hash=sessionHash(code);
    const changed=db.prepare(`UPDATE help_questions SET verification_hash=?,verification_expires=?,sent_at=?
      WHERE id=? AND closed_at IS NULL AND verified_at IS NULL AND (sent_at IS NULL OR sent_at<=?)`)
      .run(hash,now+20*60000,now,invite.id,now-60000).changes;
    if(!changed)return json(429,{error:'Wait one minute before requesting another code.'});
    try{
      const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(10000),
        headers:{authorization:'Bearer '+process.env.STUDYNAIJA_EMAIL_KEY,'content-type':'application/json'},
        body:JSON.stringify({from:process.env.STUDYNAIJA_EMAIL_FROM,to:[user.email],subject:'StudyNaija private question verification',
          text:'Enter this code on StudyNaija to open the private question: '+code+'\n\nThis code expires in 20 minutes.'})});
      if(!response.ok)throw Error('Email delivery failed');
      return json(200,{ok:true});
    }catch{
      db.prepare('UPDATE help_questions SET verification_hash=NULL WHERE id=? AND verification_hash=?').run(invite.id,hash);
      return json(502,{error:'Could not send the email. Try again in a minute.'});
    }
  }
  if(path==='/auth/help/verify'){
    if(typeof body?.code!=='string'||!/^[a-f0-9]{32}$/.test(body.code))return json(400,{error:'Enter the verification code from your inbox.'});
    const changed=db.prepare(`UPDATE help_questions SET verified_at=?,helper_id=?,verification_hash=NULL
      WHERE id=? AND closed_at IS NULL AND verification_hash=? AND verification_expires>? AND verified_at IS NULL`)
      .run(now,user.id,invite.id,sessionHash(body.code),now).changes;
    return changed?json(200,{ok:true}):json(400,{error:'The verification code is incorrect or expired.'});
  }
  if(path==='/auth/help/reply'){
    if(!invite.verified_at||invite.helper_id!==user.id)return json(403,{error:'Verify your invited email before replying.'});
    const reply=typeof body.reply==='string'?body.reply.trim():'';
    if(!reply||reply.length>4000)return json(400,{error:'Enter a reply of up to 4,000 characters.'});
    const changed=db.prepare('UPDATE help_questions SET reply=? WHERE id=? AND helper_id=? AND closed_at IS NULL AND reply IS NULL')
      .run(reply,invite.id,user.id).changes;
    return changed?json(200,{ok:true}):json(409,{error:'This question has already been answered or closed.'});
  }
  return json(404,{error:'Not found.'});
}

export function privateHelpPage({db,user,token,questionId,inbox,shell,escape}){
  const link=helpTokenValid(token);
  if(link||questionId!==null){
    const row=link?findHelpInvite(db,token):findVerifiedHelpQuestion(db,user,questionId);
    if(!row||row.closed_at||row.expires_at<=Date.now())return {status:404,html:shell('Private question','<h1>Invitation unavailable</h1><p>This question link has expired or been closed.</p>')};
    if(!user)return {status:200,html:shell('Private question',`<h1>You’ve been invited to help</h1><p>Use the email address the student invited to read and answer one private question.</p><p><a href="/login?helpInvite=${token}">Log in</a> · <a href="/register?helpInvite=${token}">Create a helper account</a></p>`)};
    if(user.email!==row.email||user.id===row.student_id||user.role==='owner')
      return {status:403,html:shell('Private question','<h1>Different email required</h1><p>Sign out and use the email address that was invited.</p>'+helpLogout)};
    const verified=row.verified_at&&row.helper_id===user.id;
    return {status:200,html:shell('Private question',`
      ${verified?`<nav class="help-navigation"><a href="/help?inbox=1">← Helper Dashboard</a></nav><h1>${escape(row.title)}</h1><p class="help-copy">${escape(row.question)}</p>
        ${row.reply?`<h2>Your reply</h2><p class="help-copy">${escape(row.reply)}</p>`:
          '<form method="post" data-help-action="reply"><label>Your reply<textarea class="input" name="reply" rows="5" maxlength="4000" required></textarea></label><button>Send reply</button></form>'}`:
        '<h1>Verify your email</h1><p>We’ll send a code to the invited email on your account.</p><form method="post" data-help-action="send"><button>Send verification code</button></form><form method="post" data-help-action="verify"><label>Verification code<input name="code" required minlength="32" maxlength="32" autocomplete="one-time-code"></label><button>Open question</button></form>'}
      <p id="help-status" role="status"></p>${helpLogout}${helpPageScript(token,questionId)}`)};
  }
  if(!user)return {status:302};
  if(user.role==='owner')return {status:403,html:shell('Private help','<h1>Private help</h1><p>Use the Owner dashboard to manage StudyNaija.</p><a href="/admin">Owner dashboard</a>')};
  if(inbox||user.role!=='student'){
    const questions=db.prepare(`SELECT id,title,reply IS NOT NULL AS answered FROM help_questions
      WHERE helper_id=? AND email=? AND verified_at IS NOT NULL AND closed_at IS NULL
      AND expires_at>? ORDER BY created_at DESC,id DESC LIMIT 50`).all(user.id,user.email,Date.now());
    return {status:200,html:shell('Helper Dashboard',`<h1>Helper Dashboard</h1><p>Open a question you’ve verified access to. Use the original invitation link for a new question.</p>
      <h2>Invited questions</h2>${questions.length?questions.map(question=>
        `<article class="help-record"><p><strong>${escape(question.title)}</strong> · ${question.answered?'Answered':'Awaiting reply'}</p><a href="/help?question=${question.id}">Open question</a></article>`).join('')
        :'<p>No verified questions are available.</p>'}
      ${user.role==='student'?'<p><a href="/help">My Questions</a></p>':''}${helpLogout}`)};
  }
  const rows=listHelpQuestions(db,user);
  return {status:200,html:shell('My Questions',`<nav class="help-navigation" aria-label="Student navigation"><a href="/"><span aria-hidden="true">←</span> Dashboard</a></nav><h1>My Questions</h1><p>Ask someone you trust for help or check for a reply.</p>
    <form method="post" data-help-action="create">
      <h2>Ask for help</h2><p>Choose a parent, guardian, or teacher you know. Keep your question focused on what you’re studying.</p>
      <label>Who can help?<select name="relationship"><option>Parent</option><option>Guardian</option><option>Teacher</option></select></label>
      <label>Their email<input name="email" type="email" maxlength="254" required></label>
      <label>Question title<input name="title" maxlength="100" required></label>
      <label>Your question<textarea class="input" name="question" rows="4" maxlength="4000" required></textarea></label>
      <button>Create private link</button>
    </form><p id="help-status" role="status"></p><div id="private-question-link" hidden>
      <label for="help-share">Private invitation link</label><input id="help-share" readonly><button type="button" id="help-copy-link">Copy invitation link</button>
    </div><h2>Recent questions</h2>
    ${rows.length?rows.map(row=>`<details class="help-record"><summary>${escape(row.title)} · ${row.closedAt?'Closed':row.reply?'Answered':Date.now()-row.createdAt>=day*7?'Expired':'Waiting for a reply'}</summary>
      <p class="help-copy">${escape(row.question)}</p>${row.reply?`<p><strong>Reply</strong></p><p class="help-copy">${escape(row.reply)}</p>`:''}
      ${row.closedAt?'':`<form method="post" data-help-action="close"><input type="hidden" name="id" value="${row.id}"><button>Close question</button></form>`}${row.reportedAt?'<p>Reported to the Owner. Helper access ended.</p>':`<details class="help-record"><summary>Report a concern</summary>
        <p>Reporting sends only the selected reason to the Owner and ends access to this question.</p>
        <form method="post" data-help-action="report"><input type="hidden" name="id" value="${row.id}">
        <label>Reason<select name="reason" required><option value="">Choose a reason</option>${Object.entries(reportReasons).map(([key,label])=>`<option value="${key}">${escape(label)}</option>`).join('')}</select></label>
        <button>Report and close question</button></form></details>`}</details>`).join(''):'<p>No questions yet.</p>'}
    ${helpPageScript('')}`)};
}

const helpLogout='<form method="post" id="help-logout"><button>Log out</button></form><script>document.getElementById("help-logout").onsubmit=async e=>{e.preventDefault();try{const r=await fetch("/auth/logout",{method:"POST"});if(r.ok)location.assign("/login")}catch{}};</script>';

function helpPageScript(token,questionId=null){
  return `<script>
    const helpToken=${JSON.stringify(token)};
    const helpQuestionId=${JSON.stringify(questionId)};
    const status=document.getElementById('help-status');
    for(const form of document.querySelectorAll('[data-help-action]')){
      form.onsubmit=async event=>{
        event.preventDefault();
        const button=form.querySelector('button');
        if(button.disabled)return;
        const action=form.dataset.helpAction;
        if(action==='close'&&!confirm('Close this question and end the helper’s access?'))return;
        const body=Object.fromEntries(new FormData(form));
        if(action==='close'||action==='report')body.id=Number(body.id);
        if(helpToken)body.token=helpToken;
        if(helpQuestionId!==null)body.questionId=helpQuestionId;
        button.disabled=true;
        try{
          const response=await fetch('/auth/help/'+action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
          const result=await response.json();
          if(!response.ok)throw Error(result.error);
          if(action==='create'){
            const link=new URL('/help?token='+result.token,location.origin).href;
            const field=document.getElementById('help-share');
            field.value=link;
            document.getElementById('private-question-link').hidden=false;
            document.getElementById('help-copy-link').onclick=async ()=>{
              try{await navigator.clipboard.writeText(link);status.textContent='Invitation link copied.'}
              catch{field.focus();field.select();status.textContent='Select Copy on your device.'}
            };
            status.textContent='Share this link privately. It expires after seven days.';
            form.reset();
          }else if(action==='send'&&!result.verified){status.textContent='Check your inbox for the verification code.'}
          else location.reload();
        }catch(error){status.textContent=error.message||'Could not complete this action.'}
        finally{button.disabled=false}
      };
    }
  </script>`;
}
