function liveClassCard(room){
  const start=new Date(room.startsAt);
  return `<article class="review live-room-card">
    <div class="row spread"><h4>${safe(room.title)}</h4><span class="pill">${safe(room.subject)}</span></div>
    <p class="muted">${safe(room.teacher)} · <time datetime="${start.toISOString()}">${safe(start.toLocaleString('en-NG',{dateStyle:'medium',timeStyle:'short'}))}</time></p>
    ${room.code?`<p><strong>Student class code:</strong> <code>${safe(room.code)}</code></p>`:''}
    <a class="btn outline sm" href="${safe(room.meetingUrl)}" target="_blank" rel="noopener noreferrer">Open meeting link <span aria-hidden="true">↗</span></a>
  </article>`;
}

async function openLiveClassrooms(){
  const view=$('#view');
  view.innerHTML='<section class="panel"><h2>Live classes</h2><p role="status">Loading your classes…</p></section>';
  const loading=view.firstElementChild;
  try{
    const {classes,canTeach}=await adminRequest('classrooms');
    if(!loading.isConnected)return;
    const now=Date.now();
    const upcoming=classes.filter(room=>room.startsAt>now).sort((a,b)=>a.startsAt-b.startsAt);
    const earlier=classes.filter(room=>room.startsAt<=now).sort((a,b)=>b.startsAt-a.startsAt);
    view.innerHTML=`<div class="dashboard-intro live-classes-intro"><div><h2>Live classes</h2>
      <p>Find your next lesson or join with a class code from your school’s teacher.</p></div></div>
    <section class="panel live-schedule" aria-labelledby="live-upcoming-title">
      <h3 id="live-upcoming-title">Upcoming lessons</h3>
      ${upcoming.length?upcoming.map(liveClassCard).join(''):'<p class="muted">No upcoming lessons yet.</p>'}
    </section>
    <div class="two live-class-actions">
      <form class="panel" method="post" id="live-join-form"><h3>Join a class</h3><p class="muted">Use the code from your school’s teacher. Your school name, city and state must match their registration.</p>
        <div class="field"><label for="live-class-code">Class code</label><input class="input" id="live-class-code" name="code" minlength="16" maxlength="16" pattern="[A-Fa-f0-9]{16}" autocomplete="off" required></div>
        <button type="submit" class="btn">Join class</button><p role="status" class="notice"></p>
      </form>
      ${canTeach?`<form class="panel" method="post" id="live-create-form"><h3>Schedule a live class</h3>
        <div class="field"><label for="live-class-title">Class title</label><input class="input" name="title" id="live-class-title" maxlength="100" required placeholder="SS3 Biology"></div>
        <div class="field"><label for="live-class-start">Start time (your device time)</label><input class="input" name="start" id="live-class-start" type="datetime-local" required></div>
        <div class="field"><label for="live-class-url">Meeting link</label><input class="input" name="meetingUrl" id="live-class-url" type="url" maxlength="1800" required><p class="notice">Use a Google Meet, Zoom or Teams join link. Set up your meeting so you can admit students yourself.</p></div>
        <button type="submit" class="btn">Create class</button><p role="status" class="notice"></p>
      </form>`:''}
    </div>
    ${earlier.length?`<details class="panel live-class-history"><summary>Earlier lessons (${earlier.length})</summary>${earlier.map(liveClassCard).join('')}</details>`:''}`;
    wireLiveClassForm($('#live-join-form'),'classrooms/join',fields=>({code:fields.get('code')}));
    const create=$('#live-create-form');
    if(create)wireLiveClassForm(create,'classrooms',fields=>({
      title:fields.get('title'),meetingUrl:fields.get('meetingUrl'),startsAt:new Date(fields.get('start')).getTime()
    }));
  }catch{
    if(loading.isConnected)loading.innerHTML='<h2>Live classes</h2><p role="alert">Could not load your classes.</p><button class="btn outline" onclick="openLiveClassrooms()">Try again</button>';
  }
}

function wireLiveClassForm(form,route,payload){
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const button=form.querySelector('button'),status=form.querySelector('[role=status]');
    if(button.disabled)return;
    button.disabled=true;
    status.textContent='Saving…';
    try{
      await adminRequest(route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload(new FormData(form)))});
      if(form.isConnected)openLiveClassrooms();
    }catch(error){status.textContent=error.message}
    finally{button.disabled=false}
  });
}

function openStudyCommunity(){
  const view=$('#view');
  view.innerHTML=`<div class="dashboard-intro community-intro"><div><h2>Teachers &amp; Family</h2><p>Ask someone you know for help or plan your next study session together.</p></div></div>
    ${window.STUDYNAIJA_LOCAL?`<section class="panel community-help"><div><h3>Ask for help</h3>
      <p class="muted">Share one study question privately with a parent, guardian, or teacher you know.</p></div>
      <a class="btn" href="/help">Open My Questions <span aria-hidden="true">→</span></a></section>`:''}
    <div class="community-grid">
    ${window.STUDYNAIJA_LOCAL?`<section class="panel"><h3>Invite my teacher</h3><p>Copy a one-use link and share it privately with a teacher who agrees to join. They’ll verify their staff email before they can schedule classes.</p><button class="btn" id="create-student-teacher-link">Create invitation link</button><div id="student-teacher-link" aria-live="polite"></div></section>`:''}
    

    <details class="panel community-request"><summary>Ask the Owner to invite a teacher</summary><form method="post" id="student-teacher-request">
      <p class="muted">Ask your teacher first. The Owner reviews the request and handles the invitation. Enter only their name and subject.</p>
      <div class="two"><div class="field"><label for="request-teacher">Teacher’s name</label><input class="input" id="request-teacher" name="teacher" maxlength="80" required></div>
      <div class="field"><label for="request-subject">Subject</label><input class="input" id="request-subject" name="subject" maxlength="80" required></div></div>
      <button class="btn" type="submit">Send request</button><p class="notice" role="status"></p></form></details>
    <section class="panel community-planner"><h3>Family study planner</h3><p class="muted">Create a short plan you can share with your parent or guardian. It contains only the exam and practice routine you choose.</p>
      <div class="two"><div class="field"><label for="family-exam">Exam to prepare for</label><select class="input" id="family-exam"><option>JAMB</option><option>WAEC</option><option>NECO</option></select></div>
      <div class="field"><label for="family-time">Time per session</label><select class="input" id="family-time"><option value="15">15 minutes</option><option value="20" selected>20 minutes</option><option value="30">30 minutes</option></select></div></div>
      <div class="field"><label for="family-plan">Study plan</label><textarea class="input" id="family-plan" rows="4" readonly></textarea></div>
      <button class="btn outline" id="copy-family-plan">Copy study plan</button><p class="notice" id="family-plan-status" role="status"></p></section></div>`;
  const exam=$('#family-exam'),time=$('#family-time'),plan=$('#family-plan'),planStatus=$('#family-plan-status');
  const updatePlan=()=>{
    plan.value='My '+exam.value+' study plan\nSet aside '+time.value+' minutes for each session.\nReview one topic and answer a few practice questions.\nPick one thing to explain or ask about at the next family check-in.';
    planStatus.textContent='';
  };
  exam.onchange=updatePlan;
  time.onchange=updatePlan;
  updatePlan();
  $('#copy-family-plan').onclick=async ()=>{
    try{
      await navigator.clipboard.writeText(plan.value);
      planStatus.textContent='Study plan copied.';
    }catch{
      plan.focus();
      plan.select();
      planStatus.textContent='Study plan selected. Use your device’s copy command.';
    }
  };
  const create=$('#create-student-teacher-link');
  if(create)create.onclick=async ()=>{
    const target=$('#student-teacher-link');
    create.disabled=true;
    try{
      const response=await fetch('/auth/teacher-invite/create',{method:'POST'});
      const result=await response.json();
      if(!response.ok)throw Error(result.error);
      const link=new URL('/teacher-join?invite='+result.token,location.origin).href;
      target.innerHTML='<p>Copy this link. It expires in seven days.</p><input class="input" aria-label="Teacher invitation link" readonly><button class="btn outline sm">Copy link</button>';
      const field=target.querySelector('input'),copy=target.querySelector('button');
      field.value=link;
      copy.onclick=async ()=>{try{await navigator.clipboard.writeText(link);copy.textContent='Copied'}catch{field.select()}};
    }catch(error){target.textContent=error.message}
    finally{create.disabled=false}
  };
  const form=$('#student-teacher-request');
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const button=form.querySelector('button'),status=form.querySelector('[role=status]');
    if(button.disabled)return;
    button.disabled=true;
    try{
      await adminRequest('teacher-requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      form.reset();
      status.textContent='Request sent to the Owner for review.';
    }catch(error){status.textContent=error.message}
    finally{button.disabled=false}
  });
}

async function loadTeacherRequests(){
  const target=$('#owner-teacher-requests');
  if(!target)return;
  try{
    const {requests}=await adminRequest('admin/teacher-requests');
    if(!target.isConnected)return;
    target.innerHTML=requests.length?requests.map(item=>`<article class="review"><div class="row spread">
      <strong>${safe(item.teacher)} · ${safe(item.subject)}</strong><span class="pill">${safe(item.status)}</span></div>
      <p class="muted">Requested by ${safe(item.student)}</p>
      ${item.status==='Pending'?`<div class="row"><button class="btn sm" data-use-request="${item.id}">Use in invitation</button><button class="btn outline sm" data-request="${item.id}">Mark reviewed</button></div>`:''}</article>`).join(''):'<p class="muted">No teacher requests yet.</p>';
    target.onclick=async event=>{
      const use=event.target.closest('[data-use-request]');
      if(use){
        const request=requests.find(item=>item.id===Number(use.dataset.useRequest));
        if(!request)return;
        const form=$('#owner-invite-form'), email=$('#teacher-email');
        $('#teacher-name').value=request.teacher;
        $('#teacher-subject').value=request.subject;
        email.value='';
        form.scrollIntoView({block:'center'});
        email.focus({preventScroll:true});
        $('#owner-invite-prefill-status').textContent='Add the teacher’s email address to create the invitation.';
        return;
      }
      const button=event.target.closest('[data-request]');
      if(!button||button.disabled)return;
      button.disabled=true;
      try{
        await adminRequest('admin/teacher-requests',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id:Number(button.dataset.request)})});
        loadTeacherRequests();
      }catch(error){$('#owner-teacher-request-status').textContent=error.message;button.disabled=false}
    };
  }catch{if(target.isConnected)target.textContent='Could not load student requests. Reload this page to try again.'}
}
