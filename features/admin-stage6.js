// Owner-only UI is backed by server-side authorization. No client role can grant access.
let adminAuthorized=false, teacherMembership=null, adminInvitations=[];
const oldStage6Enter=enterApp;
enterApp=function(){oldStage6Enter();loadAdminRole()};
async function studyNaijaLogout(){
  if(!confirm('Sign out of StudyNaija? Any study notes saved only on this device will remain here.'))return;
  if (!window.STUDYNAIJA_LOCAL) {
    window.top.location.href='/signout-with-chatgpt?return_to=%2F';
    return;
  }
  try {
    const response=await fetch('/auth/logout',{method:'POST',credentials:'same-origin'});
    if (!response.ok) throw Error('Logout failed');
    window.location.assign('/login');
  } catch {
    alert('StudyNaija could not log you out. Please try again.');
  }
}
function studentAuthControls(){
  if(!document.getElementById('student-logout')){
    const out=document.createElement('button');out.id='student-logout';out.className='side-link';out.innerHTML='<span class="student-nav-icon" aria-hidden="true">↪</span><span>Log out</span>';out.onclick=studyNaijaLogout;
    document.getElementById('student-nav-account').append(out);
  }
}
function bootAdminPage(){
  if(!window.STUDYNAIJA_ADMIN_ENTRY)return;
  document.body.classList.add('admin-mode');
  const style=document.createElement('style');style.textContent='.admin-mode .sidebar{display:none}.admin-mode .app-layout{display:block}.admin-mode .appmain{max-width:1100px;margin:auto}.auth-nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.auth-nav a{font-size:14px}';document.head.append(style);
  $('#landing').style.display='none';$('#app').classList.add('active');
  const sidebar=document.querySelector('.app-layout > .sidebar');
  sidebar.insertAdjacentHTML('afterend',ownerSidebar());
  const header=document.querySelector('.nav');
  header.querySelector('.navlinks')?.remove();
  const brand=header.querySelector('.brand');
  brand.href='/admin';
  brand.removeAttribute('onclick');
  const actions=document.createElement('div');actions.className='auth-nav';
  const back=document.createElement('a');back.className='btn outline sm';back.href='/';back.textContent='Student website';
  const logout=document.createElement('button');logout.className='btn sm';logout.textContent='Log out';logout.onclick=studyNaijaLogout;
  if(!window.STUDYNAIJA_LOCAL)actions.append(back);
  actions.append(logout);header.append(actions);
  setupOwnerCommandSearch(actions);
  const open=document.querySelector('.nav > .btn');if(open)open.remove();
  window.addEventListener('hashchange',()=>{if(current==='admin'&&adminAuthorized)showOwnerSection(true)});
  loadAdminRole().then(()=>page('admin'));
}
function setupOwnerCommandSearch(actions){
  actions.insertAdjacentHTML('afterbegin',`<button type="button" class="btn outline sm" id="owner-search-open" aria-keyshortcuts="Control+k Meta+k">Search <kbd>Ctrl+K</kbd></button>
    <dialog id="owner-search-dialog" aria-labelledby="owner-search-title">
      <div class="row spread"><h2 id="owner-search-title">Search Owner dashboard</h2><form method="dialog"><button class="btn outline sm">Close</button></form></div>
      <label for="owner-search-query">Student name, question text or question ID</label>
      <input id="owner-search-query" class="input" type="search" maxlength="100" autofocus>
      <p id="owner-search-status" role="status"></p><ul id="owner-search-results"></ul>
    </dialog>`);
  const opener=$('#owner-search-open'), dialog=$('#owner-search-dialog'), input=$('#owner-search-query');
  const status=$('#owner-search-status'), results=$('#owner-search-results');
  const open=()=>{if(!dialog.open)dialog.showModal();input.focus()};
  opener.onclick=open;
  dialog.addEventListener('close',()=>opener.focus());
  document.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
      event.preventDefault();open();
    }
  });
  let timer, request;
  input.addEventListener('input',()=>{
    clearTimeout(timer);
    request?.abort();
    results.replaceChildren();
    const term=input.value.trim();
    status.textContent=term?'Searching…':'';
    if(!term)return;
    timer=setTimeout(async ()=>{
      const pending=new AbortController();
      request=pending;
      try{
        const {students,questions}=await adminRequest('admin/search?'+new URLSearchParams({q:term}),{signal:pending.signal});
        if(pending.signal.aborted)return;
        status.textContent=students.length||questions.length?'':'No matching students or questions.';
        results.innerHTML=students.map(student=>`<li><a href="/admin/students?student=${encodeURIComponent(student.id)}"><strong>${safe(student.name)}</strong><span>Student · ${safe(student.level)}</span></a></li>`).concat(
          questions.map(question=>`<li><a href="/admin/question-bank?question=${Number(question.id)}"><strong>${safe(question.question)}</strong><span>Question #${Number(question.id)} · ${safe(question.board)} · ${safe(question.subject)}</span></a></li>`)
        ).join('');
      }catch{if(!pending.signal.aborted)status.textContent='Search unavailable. Try again.'}
    },200);
  });
}
function addAuthLanding(){
  if(!window.STUDYNAIJA_ADMIN_ENTRY){
    const header=document.querySelector('.nav');const open=header.querySelector('.btn');if(open)open.remove();
    const actions=document.createElement('div');actions.className='auth-nav';
    if (window.STUDYNAIJA_LOCAL) {
      const logout=document.createElement('button');logout.className='btn sm';logout.textContent='Log out';logout.onclick=studyNaijaLogout;
      actions.append(logout);
    } else actions.innerHTML='<a class="btn outline sm" target="_top" href="/signin-with-chatgpt?return_to=%2F">Log in</a><a class="btn sm" target="_top" href="/signin-with-chatgpt?return_to=%2F">Sign up</a>';
    header.append(actions);
    const hero=document.querySelector('.hero-actions');
    if(hero){const p=document.createElement('p');p.className='notice';p.textContent=window.STUDYNAIJA_LOCAL?'You are signed in to your local StudyNaija account.':'Sign in with ChatGPT to use the private beta.';hero.after(p)}
  }
}
addAuthLanding();studentAuthControls();bootAdminPage();
async function adminRequest(path,options){
  const res=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',...options});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Request failed');
  return data;
}
async function loadAdminRole(){
  try{
    const role=await adminRequest('admin/status');adminAuthorized=role.owner;teacherMembership=role.teacher;
    let nav=document.getElementById('admin-nav');
    // Administration lives on a separate, server-authorized /admin route.
    if(!adminAuthorized&&nav)nav.remove();
    if(teacherMembership&&!document.getElementById('teacher-role')){
      const p=document.createElement('p');p.id='teacher-role';p.className='notice';p.textContent='Teacher account: '+teacherMembership.name+' · '+teacherMembership.subject;
      document.querySelector('.sidebar').append(p);
    }
  }catch{adminAuthorized=false}
}
const oldStage6Page=page;
page=function(name){
  if(name==='live-classes'||name==='study-community'){
    if(mock?.active){
      if(!confirm('Leave your active JAMB mock? Your answers will remain on this device.'))return;
      stopClock();mock.active=false;
    }
    current=name;quiz=null;
    document.querySelectorAll('.side-link').forEach(button=>button.classList.toggle('active',button.dataset.page===name));
    if(name==='live-classes')openLiveClassrooms();else openStudyCommunity();
    return;
  }
  if(name==='admin'){
    current='admin';quiz=null;
    document.querySelectorAll('.side-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='admin'));
    if(!adminAuthorized){$('#view').innerHTML='<div class="panel"><h2>Owner access required</h2><p>This page is only available to the StudyNaija owner.</p></div>';return}
    $('#view').innerHTML=adminShell();showOwnerSection();loadAdminOverview();refreshAdmin();loadOwnerStudents();return;
  }
  oldStage6Page(name);
};
function ownerSidebar(){
  const groups=[
    ['Main',[['admin-overview','Overview','⌂'],['admin-students','Students','♙']]],
    ['Content & exams',[['admin-content','Learning content','▤'],['admin-question-bank','Question Bank','▣']]],
    ['Operations',[['admin-teachers','Teachers & invitations','♧'],['admin-subscriptions','Subscriptions','₦'],...(window.STUDYNAIJA_LOCAL?[['admin-support','Support','?']]:[])]],
    ['System',[['admin-settings','Settings','⚙']]]
  ];
  return `<aside class="owner-sidebar"><div class="row spread"><div class="owner-sidebar-heading">StudyNaija <span>Owner workspace</span></div><button class="btn outline sm" type="button" aria-controls="owner-menu" aria-expanded="true" onclick="toggleOwnerMenu(this)" aria-label="Toggle Owner navigation">☰</button></div><nav id="owner-menu" aria-label="Owner navigation">
    ${groups.map(([group,links])=>`<div class="owner-nav-group"><div class="owner-nav-label">${safe(group)}</div>${links.map(([id,label,icon])=>`<a class="side-link" aria-label="${safe(label)}" title="${safe(label)}" href="${ownerSectionPath(id)}"><span aria-hidden="true">${icon}</span><span class="owner-nav-text">${safe(label)}</span></a>`).join('')}</div>`).join('')}
    <button class="side-link owner-logout" aria-label="Log out" onclick="studyNaijaLogout()">↪ <span class="owner-nav-text">Log out</span></button>
  </nav></aside>`;
}
function toggleOwnerMenu(button){
  const collapsed=button.closest('.owner-sidebar').classList.toggle('owner-nav-collapsed');
  button.setAttribute('aria-expanded',String(!collapsed));
}
function ownerSectionPath(id){
  return id==='admin-overview'?'/admin':'/admin/'+id.slice('admin-'.length);
}
function showOwnerSection(moveFocus=false){
  const screens=[...document.querySelectorAll('#view > .owner-section')];
  const path=location.pathname.replace(/\/$/,'');
  const legacy=path==='/admin'&&screens.find(screen=>'#'+screen.id===location.hash);
  const selected=legacy||screens.find(screen=>ownerSectionPath(screen.id)===path)||screens[0];
  if(!selected)return;
  for(const screen of screens) screen.hidden=screen!==selected;
  document.querySelectorAll('.owner-sidebar a').forEach(link=>{
    const active=link.getAttribute('href')===ownerSectionPath(selected.id);
    if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  });
  if(selected.id==='admin-teachers'){loadTeacherRequests();loadOwnerTeachers();if(window.STUDYNAIJA_LOCAL)loadOwnerHelpReports()}
  if(selected.id==='admin-question-bank')loadOwnerContent();
  if(selected.id==='admin-subscriptions')loadOwnerTestPasses();
  if(selected.id==='admin-settings')loadOwnerSettings();
  if(selected.id==='admin-support')loadOwnerSupport();
  if(moveFocus){
    const heading=selected.querySelector('h2,h3');
    heading.setAttribute('tabindex','-1');
    heading.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
function adminShell(){return `<section id="admin-overview" class="owner-section">
    <div class="owner-welcome row spread"><div><h2>Owner administration</h2><p>Track how students and teachers use StudyNaija.</p></div>
      <button class="btn light" id="overview-refresh" onclick="loadAdminOverview()">Refresh overview</button></div>
    <p class="notice" role="status" id="overview-status">Loading activity…</p>
    <div class="metrics" id="admin-metrics"></div>
    <div class="owner-overview-grid"><section class="panel owner-activity" aria-labelledby="overview-exams-title">
      <h3 id="overview-exams-title">Completed exam practice</h3><div class="owner-exam-chart" id="overview-exam-chart" aria-label="Completed practice in the last seven days"></div>
      <table><thead><tr><th scope="col">Exam</th><th scope="col">Last 7 days</th><th scope="col">All time</th></tr></thead><tbody id="overview-exams"></tbody></table>
    </section>
    <section class="panel"><h3>Quick actions</h3><div class="owner-quick-actions">
      <a class="panel" href="/admin/students"><strong>Find a student</strong><span>Search the student directory →</span></a>
      <a class="panel" href="/admin/teachers"><strong>Manage teacher invitations</strong><span>Create or review invitation codes →</span></a>
      <a class="panel" href="/admin/content"><strong>Manage questions</strong><span>Review, publish, or archive questions →</span></a>
    </div></section></div></section>
    <section class="panel owner-section" id="admin-students">
      <h3>Students</h3><p class="muted">Search up to 100 recently updated student profiles.</p>
      <div class="field"><label for="owner-student-search">Search by name or class</label><input class="input" type="search" id="owner-student-search" disabled></div>
      <p class="notice" id="owner-student-count" role="status"></p><div id="owner-student-results"><p role="status">Loading student profiles…</p></div><section class="owner-student-detail" id="owner-student-detail" aria-label="Student profile" hidden></section>
    </section>
    <section class="owner-section" id="admin-teachers"><h2>Teachers &amp; invitations</h2><div class="owner-teacher-grid"><div class="panel"><h3>Invite a teacher</h3><p class="muted">Create a one-use invitation code. It expires after seven days. Invitations are not emailed automatically.</p><p id="owner-invite-prefill-status" class="notice" role="status"></p><form id="owner-invite-form" onsubmit="createTeacherInvite(event)"><div class="two"><div class="field"><label for="teacher-name">Teacher name</label><input required maxlength="80" class="input" id="teacher-name" placeholder="e.g. Mr. Clement"></div><div class="field"><label for="teacher-email">Email address</label><input required maxlength="254" type="email" class="input" id="teacher-email" placeholder="teacher@example.com"></div></div><div class="field"><label for="teacher-subject">Teaching subject</label><input required maxlength="80" class="input" id="teacher-subject" placeholder="e.g. Government"></div><button class="btn" type="submit" id="create-invite">Create invitation</button></form><div id="invite-new" aria-live="polite"></div></div>
    <div class="panel"><div class="row spread"><h3>Teacher invitations</h3><button class="btn sm outline" onclick="refreshAdmin()">Refresh</button></div><div class="owner-invite-filters two">
      <div class="field"><label for="owner-invite-search">Search invitations</label><input class="input" type="search" id="owner-invite-search" placeholder="Name, email or subject" oninput="renderOwnerInvitations()"></div>
      <div class="field"><label for="owner-invite-status">Status</label><select class="input" id="owner-invite-status" onchange="renderOwnerInvitations()"><option value="All">All statuses</option><option>Pending</option><option>Accepted</option><option>Expired</option><option>Revoked</option></select></div>
    </div><p class="notice" id="owner-invite-count" role="status"></p><div id="admin-invitations"><p class="muted">Loading invitations…</p></div></div></div><section class="panel"><h3>Student requests</h3><p class="muted">Review requests before creating a teacher invitation.</p><p id="owner-teacher-request-status" class="notice" role="status"></p><div id="owner-teacher-requests">Loading requests…</div></section><section class="panel"><h3>Activated teachers</h3><p class="notice">Shows up to 100 recently activated teaching profiles.</p><div id="owner-teacher-roster" role="status">Loading teachers…</div></section>${window.STUDYNAIJA_LOCAL?'<section class="panel"><h3>Private-help reports</h3><p class="muted">Reports show the selected reason and review status.</p><p class="notice" role="status" id="owner-help-report-status"></p><div id="owner-help-report-list">Loading reports…</div></section>':''}</section>
    <section class="panel owner-section" id="admin-content">
      ${window.STUDYNAIJA_LOCAL?'<p class="muted">Manage the student JAMB guide in <a href="/admin/settings#owner-jamb-guide">Settings</a>.</p>':''}
      <h3>Learning content</h3><a class="btn outline" href="/admin/question-bank">Open Question Bank</a>
    </section>
    <section class="panel owner-section" id="admin-question-bank">
      <h3>Question Bank</h3><p class="muted">Search, publish and archive exam practice questions.</p>
      <details class="panel" ontoggle="if(this.open)loadQuestionReports()"><summary>Needs Review</summary>
        <p class="notice" id="question-report-status" role="status"></p><div id="question-report-list"></div>
      </details>
      <section class="panel owner-question-form"><h4>Manage published questions</h4>
        <p class="muted">Search the full question bank. Archived questions stay available for marking sessions already started.</p>
        <div class="two">
          <div class="field"><label for="manage-question-search">Question text or #ID</label><input class="input" id="manage-question-search" type="search" maxlength="150"></div>
          <div class="field"><label for="manage-question-exam">Exam</label><select class="input" id="manage-question-exam"><option value="">All exams</option><option>JAMB</option><option>WAEC</option><option>NECO</option></select></div>
          <div class="field"><label for="manage-question-subject">Subject</label><select class="input" id="manage-question-subject"><option value="">All subjects</option>${ownerQuestionSubjectOptions()}</select></div>
          <div class="field"><label for="manage-question-status">Status</label><select class="input" id="manage-question-status"><option value="all">All questions</option><option value="active">Published</option><option value="archived">Archived</option></select></div>
        </div>
        <p class="notice" id="manage-question-feedback" role="status">Loading questions…</p><div id="manage-question-results"></div><div class="row"><button class="btn outline sm" id="manage-questions-previous" disabled>Previous page</button><button class="btn outline sm" id="manage-questions-next" disabled>Next page</button></div>
      </section>

      <form class="panel owner-question-form" id="owner-question-form" method="post" action="/api/admin/questions">
        <h4>Add an objective question</h4>
        <div class="two"><div class="field"><label for="owner-question-board">Exam</label><select class="input" id="owner-question-board" name="board"><option>JAMB</option><option>WAEC</option><option>NECO</option></select></div>
        <div class="field"><label for="owner-question-subject">Subject</label><select class="input" id="owner-question-subject" name="subject">${ownerQuestionSubjectOptions("JAMB")}</select></div></div>
        <div class="field"><label for="owner-question-text">Question</label><textarea class="input" id="owner-question-text" name="question" required maxlength="1000"></textarea></div>
        <div class="two">${['A','B','C','D'].map(letter=>`<div class="field"><label for="owner-option-${letter}">Choice ${letter}</label><input class="input" id="owner-option-${letter}" name="options" required maxlength="250"></div>`).join('')}</div>
        <div class="field"><label for="owner-correct-option">Correct choice</label><select class="input" id="owner-correct-option" name="correct" required><option value="">Choose the correct choice</option>${['A','B','C','D'].map((letter,index)=>`<option value="${index}">${letter}</option>`).join('')}</select></div>
        <div class="field"><label for="owner-question-explanation">Answer explanation</label><textarea class="input" id="owner-question-explanation" name="explanation" required maxlength="1500"></textarea></div>
        <button class="btn" type="submit">Publish to Extra practice</button>
        <p class="notice" role="status" id="owner-question-status"></p>
      </form>
      <form class="panel owner-question-form" id="owner-bulk-questions" method="post" action="/api/admin/questions/bulk">
        <h4>Bulk add questions</h4>
        <p class="muted">Choose one exam and subject. Upload or paste up to 500 questions at a time. The template header is optional.</p>
        <p class="notice">Column order: Question, Choice A, Choice B, Choice C, Choice D, Correct letter, Explanation.</p>
        <div class="two">
          <div class="field"><label for="bulk-exam">Exam</label><select id="bulk-exam" name="board" class="input"><option>JAMB</option><option>WAEC</option><option>NECO</option></select></div>
          <div class="field"><label for="bulk-subject">Subject</label><select id="bulk-subject" name="subject" class="input">${ownerQuestionSubjectOptions("JAMB")}</select></div>
        </div>
        <div class="field" id="bulk-drop-zone"><label for="bulk-file">Drop a question file here or choose a file</label><input class="input" id="bulk-file" type="file" accept=".csv,.tsv,.txt${window.STUDYNAIJA_LOCAL?',.xlsx':''}" aria-describedby="bulk-file-help">
          <p class="notice" id="bulk-file-help">Use the seven template columns. ${window.STUDYNAIJA_LOCAL?'Excel imports the first sheet. ':''}You can also paste spreadsheet rows below.</p>
          <a class="btn outline sm" download="studynaija-question-template.csv" href="data:text/csv;charset=utf-8,Question%2CChoice%20A%2CChoice%20B%2CChoice%20C%2CChoice%20D%2CCorrect%20letter%2CExplanation%0A">Download CSV template</a></div>
        <div class="field"><label for="bulk-rows">Question rows</label><textarea class="input" id="bulk-rows" name="rows" required rows="6" maxlength="2000000"></textarea></div>
        <div class="row"><button type="button" class="btn outline" id="preview-bulk">Preview rows</button><button type="submit" class="btn" id="publish-bulk" disabled>Publish batch</button></div>
        <p class="notice" role="status" id="bulk-status"></p><ol id="bulk-preview"></ol>
      </form>
    </section>
    <section class="panel study-pass owner-section" id="admin-subscriptions" aria-labelledby="owner-pass-title">
      <div class="row spread"><h3 id="owner-pass-title">Subscriptions</h3><span class="pill">Test mode</span></div>
      <dl class="pass-terms"><div><dt>Plan</dt><dd>Study Pass</dd></div><div><dt>Price</dt><dd>₦100</dd></div><div><dt>Access period</dt><dd>24 hours</dd></div><div><dt>Renewal</dt><dd>Manual</dd></div></dl>
      <p class="muted">Checkout is disabled. An active test pass lifts the local practice limits for 24 hours.</p>
      ${window.STUDYNAIJA_LOCAL?`<form id="owner-test-pass-form"><h4>Issue a test pass</h4>
        <div class="field"><label for="owner-pass-student">Student</label><select class="input" id="owner-pass-student" required disabled><option value="">Choose a student</option></select></div>
        <button class="btn" type="submit" disabled>Issue test pass</button>
      </form><p class="notice" id="owner-pass-status" role="status"></p>
      <h4>Recent test passes</h4><div id="owner-pass-list"></div>`:''}

    </section>
    ${window.STUDYNAIJA_LOCAL?'<section class="panel owner-section" id="admin-support"><h3>Support inbox</h3><p id="support-status" role="status"></p><div id="support-tickets"></div></section>':''}
    <section class="panel owner-section" id="admin-settings"><h3>Settings</h3>
      ${window.STUDYNAIJA_LOCAL?`<div class="owner-settings-layout">
      <form id="login-appearance-form" class="panel owner-settings-appearance">
        <h4>Login appearance</h4>
        <p class="muted">Preview a design before publishing it to login and sign-up.</p>
        <fieldset disabled>
          <label for="login-design">Design</label><select class="input" id="login-design" name="design"><option value="classic">Classic StudyNaija</option><option value="split">Split Screen</option><option value="blue">Blue Night</option></select>
          <label for="login-welcome">Welcome heading</label><input class="input" id="login-welcome" name="welcome" maxlength="100" placeholder="Use the default heading">
          <label for="login-preview-page">Preview page</label><select class="input" id="login-preview-page"><option value="login">Log in</option><option value="signup">Sign up</option></select>
          <div class="row"><button class="btn outline" type="button" data-preview="desktop">Desktop preview</button><button class="btn outline" type="button" data-preview="phone">Phone preview</button><button class="btn" type="submit">Publish design</button></div>
        </fieldset>
        <p role="status" id="login-appearance-status">Loading appearance…</p>
        <iframe title="Login appearance preview" id="login-appearance-preview" sandbox hidden></iframe>
      </form>
      <form id="owner-exam-settings" class="panel">
        <h4>JAMB countdown</h4>
        <p class="muted" id="owner-exam-date-hint">Set the published UTME start date for the student dashboard. Clear the date if the schedule is pending.</p>
        <fieldset disabled><div class="field"><label for="owner-jamb-date">UTME start date</label><input class="input" id="owner-jamb-date" name="jambDate" type="date" aria-describedby="owner-exam-date-hint"></div>
        <button class="btn" type="submit">Save countdown</button></fieldset>
        <p class="notice" role="status" id="owner-exam-settings-status">Loading countdown…</p>
      </form>
      ${renderOwnerJambGuide()}
      <form class="panel" id="owner-jamb-presets">
        <h4>JAMB practice presets</h4><p class="muted">Changes apply to new sessions. Full UTME keeps its two-hour timer.</p>
        <fieldset disabled>
          <div class="field"><label for="quick-minutes">Quick practice minutes</label><input class="input" id="quick-minutes" name="quickMinutes" type="number" min="5" max="120" required></div>
          <div class="field"><label for="mock-minutes">Short mock minutes</label><input class="input" id="mock-minutes" name="mockMinutes" type="number" min="5" max="120" required></div>
          <div class="field"><label for="utme-target">Full UTME practice target out of 400 (optional)</label><input class="input" id="utme-target" name="target" type="number" min="1" max="400"></div>
          <button class="btn" type="submit">Save presets</button>
        </fieldset><p class="notice" role="status">Loading presets…</p>
      </form>
      <section class="panel" aria-labelledby="owner-security-title">
      <h4 id="owner-security-title">Account security</h4><p id="owner-settings-account" class="muted">Loading owner account…</p>
      <form id="owner-password-form" method="post" action="/auth/owner-password" class="owner-password-form"><h4>Change password</h4>
        <p class="muted">Changing your password signs out all owner sessions.</p>
        <div class="field"><label for="owner-current-password">Current password</label><input class="input" id="owner-current-password" name="currentPassword" type="password" required maxlength="128" autocomplete="current-password"></div>
        <div class="field"><label for="owner-new-password">New password</label><input class="input" id="owner-new-password" name="newPassword" type="password" required minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="owner-password-hint"></div>
        <p class="notice" id="owner-password-hint">Use 12 to 128 characters.</p>
        <div class="field"><label for="owner-confirm-password">Confirm new password</label><input class="input" id="owner-confirm-password" name="confirmPassword" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></div>
        <button class="btn" type="submit">Change password</button></form>
      <p class="notice" id="owner-password-status" role="status"></p>
      <a class="btn outline" id="owner-login-again" href="/login" hidden>Log in again</a></section></div>`:
      '<p class="muted">Manage your sign-in details through your linked account.</p>'}
    </section>`}
async function loadOwnerSupport(){
  const list=$('#support-tickets'), status=$('#support-status');
  status.textContent='Loading requests…';
  try{
    const response=await fetch('/api/admin/support',{cache:'no-store'});
    if(!response.ok)throw Error();
    const {tickets}=await response.json();
    if(!list.isConnected)return;
    status.textContent=tickets.length?'Showing up to 100 recent requests.':'No support requests yet.';
    list.innerHTML=tickets.map(ticket=>`<form class="panel" data-ticket="${Number(ticket.id)}">
      <h4>${safe(ticket.category)} · #${Number(ticket.id)}</h4><p class="muted">${safe(ticket.email)} · ${safe(ticket.created_at)}</p>
      <p style="white-space:pre-wrap">${safe(ticket.message)}</p>
      <div class="field"><label>Reply<textarea class="input" name="reply" maxlength="2000" rows="3">${safe(ticket.reply)}</textarea></label></div>
      <label><input name="resolved" type="checkbox" ${ticket.resolved?'checked':''}> Resolved</label>
      <button class="btn sm" type="submit">Save reply and status</button><p role="status"></p>
    </form>`).join('');
    list.onsubmit=async event=>{
      event.preventDefault();
      const form=event.target, button=form.querySelector('button'), feedback=form.querySelector('[role=status]');
      button.disabled=true;
      try{
        const response=await fetch('/api/admin/support',{method:'PUT',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({id:Number(form.dataset.ticket),reply:form.elements.reply.value,resolved:form.elements.resolved.checked})});
        if(!response.ok)throw Error();
        feedback.textContent='Saved.';
      }catch{feedback.textContent='Could not save. Try again.'}
      finally{button.disabled=false;}
    };
  }catch{status.textContent='Could not load support requests. Reopen Support to try again.'}
}

function loadOwnerSettings(){
  const form=$('#owner-password-form');
  if(!form||form.dataset.ready)return;
  form.dataset.ready='true';
  setupLoginAppearance();
  setupOwnerExamSettings();
  setupOwnerJambGuide();
  setupOwnerJambPresets();
  const account=$('#owner-settings-account'), status=$('#owner-password-status');
  fetch('/auth/me',{cache:'no-store'}).then(async response=>{
    if(!response.ok)throw Error();
    const data=await response.json();
    if(data.user?.role!=='owner')throw Error();
    account.textContent=data.user.email;
  }).catch(()=>{account.textContent='Could not load the owner account.'});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const button=form.querySelector('button');
    if(button.disabled)return;
    const values=new FormData(form);
    const currentPassword=values.get('currentPassword'),newPassword=values.get('newPassword');
    if(newPassword!==values.get('confirmPassword')){
      status.textContent='The new passwords do not match.';
      return;
    }
    button.disabled=true;
    status.textContent='Changing password…';
    try{
      const response=await fetch('/auth/owner-password',{
        method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({currentPassword,newPassword})
      });
      const result=await response.json();
      if(!response.ok)throw Error(result.error);
      form.reset();
      form.hidden=true;
      status.textContent='Password changed. Log in again with the new password.';
      const login=$('#owner-login-again');
      login.hidden=false;
      login.focus();
    }catch(error){
      status.textContent=error.message||'Could not change the password.';
    }finally{
      button.disabled=false;
    }
  });
}

async function setupOwnerJambPresets(){
  const form=$('#owner-jamb-presets'), fields=form.querySelector('fieldset'), status=form.querySelector('[role=status]');
  const {quickMinutes,mockMinutes,target}=form.elements;
  form.onsubmit=async event=>{
    event.preventDefault();
    fields.disabled=true;
    try{
      await adminRequest('admin/jamb-presets',{method:'PUT',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({quickMinutes:quickMinutes.valueAsNumber,mockMinutes:mockMinutes.valueAsNumber,target:target.value?target.valueAsNumber:null})});
      status.textContent='Practice presets saved.';
    }catch(error){status.textContent=error.message;}
    finally{fields.disabled=false;}
  };
  try{
    const saved=await adminRequest('admin/jamb-presets');
    quickMinutes.value=saved.quickMinutes;
    mockMinutes.value=saved.mockMinutes;
    target.value=saved.target??'';
    fields.disabled=false;
    status.textContent='';
  }catch{status.textContent='Could not load presets. Reload to try again.';}
}

async function setupOwnerExamSettings(){
  const form=$('#owner-exam-settings'), status=$('#owner-exam-settings-status');
  const fields=form.querySelector('fieldset'), date=form.elements.jambDate;
  form.onsubmit=async event=>{
    event.preventDefault();
    const body=JSON.stringify({jambDate:date.value});
    fields.disabled=true;
    try{
      const response=await fetch('/api/admin/exam-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body});
      const result=await response.json();
      if(!response.ok)throw Error(result.error);
      status.textContent=result.jambDate?'Countdown saved.':'Countdown cleared.';
    }catch(error){status.textContent=error.message||'Could not save the countdown.'}
    finally{fields.disabled=false;}
  };
  try{
    const response=await fetch('/api/admin/exam-settings',{cache:'no-store'});
    if(!response.ok)throw Error();
    date.value=(await response.json()).jambDate;
    status.textContent='';
    fields.disabled=false;
  }catch{status.textContent='Could not load the countdown. Reload to try again.'}
}

async function setupLoginAppearance(){
  const form=$('#login-appearance-form'), status=$('#login-appearance-status');
  const fields=form.querySelector('fieldset'), frame=$('#login-appearance-preview');
  const values=()=>Object.fromEntries(new FormData(form));
  form.querySelectorAll('[data-preview]').forEach(button=>button.onclick=()=>{
    frame.dataset.size=button.dataset.preview;
    frame.src='/admin/login-preview?'+new URLSearchParams({...values(),page:$('#login-preview-page').value});
    frame.hidden=false;
  });
  form.onsubmit=async event=>{
    event.preventDefault();
    const body=JSON.stringify(values());
    fields.disabled=true;
    try{
      const response=await fetch('/api/admin/login-appearance',{method:'PUT',headers:{'Content-Type':'application/json'},body});
      if(!response.ok)throw Error((await response.json()).error);
      status.textContent='Design published on login and sign-up.';
    }catch(error){status.textContent=error.message||'Could not publish the design.'}
    finally{fields.disabled=false;}
  };
  try{
    const response=await fetch('/api/admin/login-appearance');
    if(!response.ok)throw Error();
    const {design,welcome}=await response.json();
    form.elements.design.value=design;
    form.elements.welcome.value=welcome;
    status.textContent='Choose a design to preview or publish.';
    fields.disabled=false;
  }catch{status.textContent='Could not load appearance settings. Reload to try again.'}
}
function loadOwnerTestPasses(){
  const form=$('#owner-test-pass-form');
  if(!form||form.dataset.ready)return;
  form.dataset.ready='true';
  const select=$('#owner-pass-student'), list=$('#owner-pass-list'), status=$('#owner-pass-status');
  async function refresh(){
    const {passes}=await adminRequest('admin/test-passes');
    list.innerHTML=passes.length?`<ul class="dashboard-results">${passes.map(pass=>`
      <li><div><strong>${safe(pass.name)} · ${safe(pass.status)}</strong><span>Expires ${safe(new Date(pass.expiresAt).toLocaleString('en-NG'))}</span></div>
      ${pass.status==='Active'?`<button class="btn outline sm" data-pass-student="${safe(pass.studentId)}" data-pass-issued="${pass.issuedAt}">Revoke</button>`:''}</li>`).join('')}</ul>`:'<p class="muted">No test passes issued yet.</p>';
  }
  async function update(method,body,success){
    if(form.dataset.saving)return;
    form.dataset.saving='true';
    status.textContent='Updating test passes…';
    try{
      await adminRequest('admin/test-passes',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});
      status.textContent=success;
      try{await refresh()}catch{status.textContent=success+' Reload this page to refresh the list.'}
    }catch(error){status.textContent=error.message}
    finally{delete form.dataset.saving}
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(select.value)update('POST',{studentId:select.value},'Test pass issued for 24 hours.');
  });
  list.addEventListener('click',event=>{
    const button=event.target.closest('[data-pass-student]');
    if(button&&confirm('Revoke this test pass?'))update('DELETE',{
      studentId:button.dataset.passStudent,issuedAt:Number(button.dataset.passIssued)
    },'Test pass revoked.');
  });
  status.textContent='Loading test passes…';
  Promise.all([refresh(),adminRequest('admin/students')]).then(([, {students}])=>{
    for(const student of students)select.add(new Option(student.name+' · '+student.level,student.id));
    select.disabled=!students.length;
    form.querySelector('button').disabled=!students.length;
    status.textContent=students.length?'':'A student profile is required to issue a test pass.';
  }).catch(()=>{status.textContent='Could not load test passes. Reload this page to try again.'});
}
function setupManageQuestions(){
  const search=$('#manage-question-search'), status=$('#manage-question-status'), feedback=$('#manage-question-feedback'), results=$('#manage-question-results');
  const questionId=new URLSearchParams(location.search).get('question');
  if(/^\d+$/.test(questionId||''))search.value='#'+questionId;
  const render=rows=>{
    results.innerHTML=rows.length?rows.map(item=>`<details class="review">
      <summary><strong>${safe(item.question)}</strong> <span class="pill">${item.archivedAt?'Archived':'Published'}</span></summary>
      <p class="muted">${safe(item.board)} · ${safe(item.subject)}</p>
      <ol type="A">${item.choices.map((choice,index)=>`<li>${safe(choice)}${index===item.correct?' <strong>(Correct)</strong>':''}</li>`).join('')}</ol>
      <p>${safe(item.explanation)}</p>
      <button class="btn outline sm" data-question-id="${item.id}" data-archive="${!item.archivedAt}">${item.archivedAt?'Restore question':'Archive question'}</button>
    </details>`).join(''):'<p class="muted">No matching questions.</p>';
  };
  const exam=$('#manage-question-exam'), subject=$('#manage-question-subject');
  const previous=$('#manage-questions-previous'), following=$('#manage-questions-next');
  let cursor=null,nextCursor=null,history=[],latestRequest=0,searchDelay;
  async function refresh(message){
    clearTimeout(searchDelay);
    const request=++latestRequest;
    const params=new URLSearchParams({q:search.value.trim(),board:exam.value,subject:subject.value,status:status.value});
    if(cursor!==null)params.set('before',cursor);
    previous.disabled=true;
    following.disabled=true;
    feedback.textContent='Searching question bank…';
    try{
      const data=await adminRequest('admin/questions?'+params);
      if(!results.isConnected||request!==latestRequest)return;
      if(!data.questions.length&&history.length){
        cursor=history.pop();
        return refresh(message);
      }
      nextCursor=data.next;
      render(data.questions);
      feedback.textContent=(message?message+' ':'')+(data.questions.length?'Page '+(history.length+1)+' · '+data.questions.length+' shown':'No questions match these filters.');
      previous.disabled=!history.length;
      following.disabled=nextCursor===null;
    }catch{
      if(!results.isConnected||request!==latestRequest)return;
      feedback.textContent=(message?message+' ':'')+'Could not search the question bank.';
      results.innerHTML='<button class="btn outline sm" data-question-retry>Try again</button>';
      previous.disabled=!history.length;
    }
  }
  const reset=()=>{cursor=null;nextCursor=null;history=[]};
  search.oninput=()=>{
    reset();clearTimeout(searchDelay);latestRequest++;
    previous.disabled=true;following.disabled=true;
    searchDelay=setTimeout(refresh,260);
  };
  for(const select of [exam,subject,status])select.onchange=()=>{reset();refresh()};
  previous.onclick=()=>{if(history.length){cursor=history.pop();refresh()}};
  following.onclick=()=>{if(nextCursor!==null){history.push(cursor);cursor=nextCursor;refresh()}};
  results.onclick=async event=>{
    if(event.target.closest('[data-question-retry]')){refresh();return}
    const button=event.target.closest('[data-question-id]');
    if(!button||button.disabled)return;
    button.disabled=true;
    const archived=button.dataset.archive==='true';
    try{
      await adminRequest('admin/questions/status',{method:'PATCH',headers:{'content-type':'application/json'},
        body:JSON.stringify({id:Number(button.dataset.questionId),archived})});
      await refresh(archived?'Question archived.':'Question restored.');
    }catch(error){feedback.textContent=error.message}
    finally{button.disabled=false}
  };
  refresh();
  return refresh;
}
function readQuestionRows(text,delimiter){
  const source=text.replace(/^\uFEFF/,'');
  const rows=[];
  let row=[], field='', quoted=false, closed=false;
  function finishField(){row.push(field.trim());field='';closed=false}
  function finishRow(){
    finishField();
    if(row.some(Boolean))rows.push(row);
    row=[];
  }
  for(let i=0;i<source.length;i++){
    const char=source[i];
    if(quoted){
      if(char==='"'&&source[i+1]==='"'){field+='"';i++}
      else if(char==='"'){quoted=false;closed=true}
      else field+=char;
      continue;
    }
    if(char===delimiter){finishField();continue}
    if(char==='\r'||char==='\n'){
      if(char==='\r'&&source[i+1]==='\n')i++;
      finishRow();continue;
    }
    if(closed){
      if(char===' ')continue;
      throw Error('Row '+(rows.length+1)+': unexpected text after a quoted cell.');
    }
    if(char==='"'&&!field.trim()){field='';quoted=true}
    else field+=char;
  }
  if(quoted)throw Error('Row '+(rows.length+1)+': a quoted cell is missing its closing quote.');
  finishRow();
  if(rows[0]?.map(cell=>cell.toLowerCase()).join('|')==='question|choice a|choice b|choice c|choice d|correct letter|explanation')
    rows.shift();
  return rows;
}

function setupBulkQuestions(refreshQuestions){
  const form=$('#owner-bulk-questions'), preview=$('#bulk-preview');
  const status=$('#bulk-status'), publish=$('#publish-bulk');
  let batch=null, sending=false;
  const reset=()=>{batch=null;publish.disabled=true;preview.replaceChildren();status.textContent=''};
  form.addEventListener('input',reset);
  const upload=$('#bulk-file'), source=$('#bulk-rows'), previewButton=$('#preview-bulk');
  let uploadedDelimiter=null;
  source.addEventListener('input',()=>{uploadedDelimiter=null});
  let selection=0;
  async function loadQuestionFile(file){
    if(!file||sending)return;
    const current=++selection;
    reset();
    try{
      if(file.size>6000000)throw Error('Choose a file under 6 MB.');
      const extension=file.name.toLowerCase().split('.').at(-1);
      const excel=extension==='xlsx'&&window.STUDYNAIJA_LOCAL;
      if(!excel&&!['csv','tsv','txt'].includes(extension))throw Error('Choose a supported file type.');
      let contents;
      if(excel){
        if(file.size>2000000)throw Error('Choose an Excel file under 2 MB.');
        const response=await fetch('/api/admin/question-spreadsheet',{method:'POST',body:file});
        const result=await response.json();
        if(!response.ok)throw Error(result.error);
        contents=result.csv;
      }else contents=await file.text();
      if(current!==selection||!form.isConnected||sending)return;
      if(contents.length>2000000)throw Error('This file exceeds the 2,000,000-character limit.');
      uploadedDelimiter=excel||extension==='csv'?',':'\t';
      source.value=contents;
      previewButton.click();
    }catch(error){if(current===selection)status.textContent=error.message}
  }
  upload.addEventListener('change',()=>{
    loadQuestionFile(upload.files[0]);
    upload.value='';
  });
  const drop=$('#bulk-drop-zone');
  drop.addEventListener('dragover',event=>event.preventDefault());
  drop.addEventListener('drop',event=>{
    event.preventDefault();
    loadQuestionFile(event.dataTransfer.files[0]);
  });
  previewButton.onclick=()=>{
    if(sending)return;
    reset();
    try{
      const fields=new FormData(form);
      const raw=fields.get('rows');
      const firstLine=raw.split(/\r\n|\n|\r/).find(line=>line.trim())||'';
      const rows=readQuestionRows(raw,uploadedDelimiter||(firstLine.includes('\t')?'\t':','));
      if(!rows.length||rows.length>500)throw Error('Enter between 1 and 500 questions.');
      const questions=rows.map((columns,i)=>{
        if(columns.length!==7)throw Error('Row '+(i+1)+': expected seven spreadsheet columns.');
        const [question,...rest]=columns;
        const options=rest.slice(0,4), letter=rest[4].toUpperCase(), explanation=rest[5];
        if(!/^[A-D]$/.test(letter))throw Error('Row '+(i+1)+': enter A, B, C or D for the correct choice.');
        if(!question||question.length>1000||!explanation||explanation.length>1500||
          options.some(option=>!option||option.length>250)||new Set(options.map(option=>option.toLowerCase())).size!==4){
          throw Error('Row '+(i+1)+': check the question, four distinct choices and explanation.');
        }
        return {question,options,correct:'ABCD'.indexOf(letter),explanation};
      });
      batch={board:fields.get('board'),subject:fields.get('subject'),questions};
      preview.innerHTML=questions.map(item=>`<li>${safe(item.question)} <span class="notice">· Correct: ${safe(item.options[item.correct])}</span></li>`).join('');
      status.textContent='Previewing '+questions.length+' questions for '+batch.board+' · '+batch.subject+'.';
      publish.disabled=false;
    }catch(error){status.textContent=error.message}
  };
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!batch||sending)return;
    sending=true;
    const payload=batch;
    for(const field of form.elements)field.disabled=true;
    status.textContent='Publishing questions…';
    try{
      const result=await adminRequest('admin/questions/bulk',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
      source.value='';
      uploadedDelimiter=null;
      reset();
      status.textContent=result.published+' questions published to '+payload.board+' → Extra practice.';
      refreshQuestions();
    }catch(error){status.textContent=error.message}
    finally{
      sending=false;
      for(const field of form.elements)field.disabled=false;
      publish.disabled=!batch;
    }
  });
}
function renderOwnerJambGuide(){
  return `<form id="owner-jamb-guide" class="panel">
    <h3>JAMB registration and exam slip guide</h3>
    <p class="muted">Publish a guide on the student dashboard or remove it at any time.</p>
    <fieldset disabled>
      <div class="field"><label for="guide-title">Title</label><input class="input" id="guide-title" name="title" maxlength="100" required value="JAMB Registration &amp; Exam Slip Guide"></div>
      <div class="field"><label for="guide-video">YouTube link</label><input class="input" id="guide-video" name="videoUrl" type="url" required value="https://youtu.be/iT1d1kqZGh4"></div>
      <div class="field"><label for="guide-checklist">Written checklist (one step per line)</label><textarea class="input" id="guide-checklist" name="checklist" maxlength="3000" rows="5">Follow JAMB’s instructions to generate your profile code.
Use an accredited CBT centre to complete your registration.
Check JAMB’s e-Facility for your exam slip when slip printing opens.
Verify your exam date, time and centre on the slip.</textarea></div>
      <div class="row"><button class="btn" type="submit">Publish guide</button><button class="btn outline" id="remove-jamb-guide" type="button" hidden>Remove guide</button></div>
    </fieldset>
    <p role="status" class="notice" id="jamb-guide-status">Loading guide…</p>
  </form>`;
}

async function setupOwnerJambGuide(){
  const form=$('#owner-jamb-guide');
  if(!form)return;
  const fields=form.querySelector('fieldset'), remove=$('#remove-jamb-guide'), status=$('#jamb-guide-status');
  async function update(method){
    const options={method};
    if(method==='PUT'){
      options.headers={'Content-Type':'application/json'};
      options.body=JSON.stringify(Object.fromEntries(new FormData(form)));
    }
    fields.disabled=true;
    try{
      const response=await fetch('/api/jamb/guide',options);
      const {guide,error}=await response.json();
      if(!response.ok)throw Error(error||'Could not update the guide.');
      if(guide){
        form.elements.title.value=guide.title;
        form.elements.videoUrl.value='https://youtu.be/'+guide.videoId;
        form.elements.checklist.value=guide.checklist;
      }
      remove.hidden=!guide;
      status.textContent=guide?'Guide is published.':'Guide is hidden from students.';
      fields.disabled=false;
    }catch(error){
      status.textContent=error.message;
      fields.disabled=method==='GET';
    }
  }
  form.addEventListener('submit',event=>{event.preventDefault();update('PUT');});
  remove.addEventListener('click',()=>update('DELETE'));
  await update('GET');
}

function ownerQuestionSubjectOptions(board){
  const jamb=['Use of English',...approvedJambSubjects];
  const labelToBank={'Use of English':'English','Literature in English':'Literature'};
  const subjects=board==='JAMB'?jamb:board?schoolSubjects:
    [...jamb,...schoolSubjects.filter(name=>!Object.values(labelToBank).includes(name)&&!jamb.includes(name))];
  return subjects.map(name=>`<option value="${safe(labelToBank[name]||name)}">${safe(name)}</option>`).join('');
}

async function loadQuestionReports(){
  const list=$('#question-report-list'), status=$('#question-report-status');
  status.textContent='Loading reports…';
  try{
    const {reports}=await adminRequest('admin/question-reports');
    if(!list.isConnected)return;
    status.textContent=reports.length?'Student reports from timed JAMB practice.':'No questions need review.';
    list.innerHTML=reports.map(report=>`<div class="review"><strong>${safe(report.subject)} · ${safe(report.id)}</strong>
      <p>${safe(report.question)}</p><p class="muted">${report.reports} · ${safe(report.reasons)}</p>
      <button class="btn outline sm" type="button" data-resolve-report="${safe(report.id)}">Mark resolved</button></div>`).join('');
    list.onclick=async event=>{
      const button=event.target.closest('[data-resolve-report]');
      if(!button||button.disabled)return;
      button.disabled=true;
      try{
        await adminRequest('admin/question-reports',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:button.dataset.resolveReport})});
        await loadQuestionReports();
      }catch{status.textContent='Could not resolve the report. Try again.';button.disabled=false;}
    };
  }catch{status.textContent='Could not load reports. Reopen Needs Review to retry.'}
}

function loadOwnerContent(){
  const content=$('#admin-question-bank');
  if(content.dataset.ready)return;
  content.dataset.ready='true';
  for(const [examId,subjectId] of [['bulk-exam','bulk-subject'],['owner-question-board','owner-question-subject']]){
    const exam=document.getElementById(examId), subject=document.getElementById(subjectId);
    exam.addEventListener('change',()=>{
      const previous=subject.value;
      subject.innerHTML=ownerQuestionSubjectOptions(exam.value);
      if([...subject.options].some(option=>option.value===previous))subject.value=previous;
    });
  }
  const refreshQuestions=setupManageQuestions();
  setupBulkQuestions(refreshQuestions);
  const questionForm=$('#owner-question-form');
  questionForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const button=questionForm.querySelector('button'), status=$('#owner-question-status');
    if(button.disabled)return;
    const data=new FormData(questionForm);
    const payload={...Object.fromEntries(data),options:data.getAll('options'),correct:Number(data.get('correct'))};
    button.disabled=true;
    status.textContent='Publishing question…';
    try{
      await adminRequest('admin/questions',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
      questionForm.reset();
      questionForm.elements.board.value=payload.board;
      questionForm.elements.subject.value=payload.subject;
      status.textContent='Published. Students can find it in '+payload.board+' → Extra practice.';
      refreshQuestions();
    }catch(error){status.textContent=error.message}
    finally{button.disabled=false}
  });

}
async function loadOwnerStudents(){
  const field=$('#owner-student-search'),target=$('#owner-student-results');
  const detail=$('#owner-student-detail');
  const count=$('#owner-student-count');
  if(field.dataset.loading==='true'||!field.disabled)return;
  field.dataset.loading='true';
  const studentId=new URLSearchParams(location.search).get('student');
  if(studentId)showOwnerStudent({dataset:{student:studentId}},detail);
  try{
    const {students}=await adminRequest('admin/students');
    if(!target.isConnected)return;
    const render=()=>{
      const term=field.value.trim().toLowerCase();
      const rows=students.filter(student=>[student.name,student.level].some(value=>value.toLowerCase().includes(term)));
      count.textContent=rows.length+(rows.length===1?' profile':' profiles');
      target.innerHTML=rows.length?`<ul class="dashboard-results owner-student-list">${rows.map(student=>
        `<li><div><strong>${safe(student.name)}</strong><span>${safe(student.level)}</span></div><button class="btn outline sm" data-student="${safe(student.id)}" aria-label="Open profile for ${safe(student.name)}">View profile</button></li>`).join('')}</ul>`
        :'<p class="muted">'+(term?'No matching students.':'No student profiles yet.')+'</p>';
    };
    field.disabled=false;
    field.addEventListener('input',render);
    target.addEventListener('click',event=>{
      const button=event.target.closest('button[data-student]');
      if(button)showOwnerStudent(button,detail);
    });
    render();
  }catch{
    if(target.isConnected)target.innerHTML='<p class="muted">Could not load student profiles.</p><button class="btn outline" onclick="loadOwnerStudents()">Try again</button>';
  }finally{
    field.dataset.loading='false';
  }
}

async function showOwnerStudent(button,detail){
  detail.ownerRequest?.abort();
  const request=detail.ownerRequest=new AbortController();
  detail.hidden=false;
  detail.innerHTML='<p role="status">Loading student profile…</p>';
  try{
    const {student,attempts}=await adminRequest('admin/student?id='+encodeURIComponent(button.dataset.student),{signal:request.signal});
    if(!detail.isConnected||detail.ownerRequest!==request)return;
    detail.innerHTML=`<div class="row spread"><h3 tabindex="-1">${safe(student.name)}</h3><button class="btn outline sm" id="owner-profile-close">Close profile</button></div>
      <p><strong>Class or exam level:</strong> ${safe(student.level)}</p>
      <p><strong>Subjects:</strong> ${student.subjects.length?student.subjects.map(safe).join(', '):'None selected'}</p>
      <h4>Recent exam practice</h4>
      ${attempts.length?`<ul class="dashboard-results">${attempts.map(attempt=>{
        const practice=attempt.board==='JAMB'?(attempt.practice==='quick'?'Quick practice':'Four-subject mock'):attempt.practice;
        return `<li><div><strong>${safe(attempt.board)} · ${safe(practice)}</strong><span>${safe(attempt.date.slice(0,10))}</span></div><strong>${Number(attempt.score)}%</strong></li>`;
      }).join('')}</ul>`:'<p class="muted">No completed JAMB, WAEC, or NECO practice yet.</p>'}`;
    detail.querySelector('h3').focus();
    detail.querySelector('#owner-profile-close').onclick=()=>{
      detail.hidden=true;
      if(button.focus)button.focus();
      else detail.querySelector('h3,h4')?.scrollIntoView({block:'nearest'});
    };
  }catch{
    if(detail.isConnected&&detail.ownerRequest===request)detail.innerHTML='<p role="alert">Could not load the student profile. Select View profile to try again.</p>';
  }
}
async function loadAdminOverview(){
  const refresh=$('#overview-refresh'), status=$('#overview-status');
  if(!refresh||refresh.disabled)return;
  refresh.disabled=true;
  status.textContent='Loading activity…';
  try{
    const overview=await adminRequest('admin/overview');
    if(!status.isConnected)return;
    const metrics=[
      ['Student profiles',overview.students],['Completed exam sessions',overview.jambAttempts+overview.schoolAttempts],
      ['Activated teachers',overview.teachers],['Pending invitations',overview.pendingInvitations]
    ];
    $('#admin-metrics').innerHTML=metrics.map(([label,count])=>
      `<div class="metric"><small>${label}</small><strong>${Number(count).toLocaleString('en-NG')}</strong></div>`).join('');
    const maxRecent=Math.max(1,...overview.exams.map(exam=>Number(exam.recent)));
    $('#overview-exam-chart').innerHTML=overview.exams.map(exam=>
      `<div class="owner-exam-bar"><strong>${safe(exam.board)}</strong><meter min="0" max="${maxRecent}" value="${Number(exam.recent)}" aria-label="${safe(exam.board)} practice sessions in the last seven days"></meter><span>${Number(exam.recent).toLocaleString('en-NG')}</span></div>`).join('');
    $('#overview-exams').innerHTML=overview.exams.map(exam=>
      `<tr><th scope="row">${safe(exam.board)}</th><td>${Number(exam.recent).toLocaleString('en-NG')}</td><td>${Number(exam.total).toLocaleString('en-NG')}</td></tr>`).join('');
    status.textContent='Updated at '+new Date().toLocaleTimeString('en-NG',{hour:'numeric',minute:'2-digit'})+'.';
  }catch{
    status.textContent='Could not refresh activity. Select Refresh overview to try again.';
  }finally{
    refresh.disabled=false;
  }
}
async function loadOwnerHelpReports(){
  const target=$('#owner-help-report-list');
  if(!target)return;
  try{
    const {reports}=await adminRequest('admin/help-reports');
    if(!target.isConnected)return;
    target.innerHTML=reports.length?`<ul class="dashboard-results">${reports.map(report=>`<li><div>
      <strong>${safe(report.category)}</strong><span>${safe(new Date(report.reportedAt).toLocaleDateString('en-NG'))} · ${report.reviewedAt?'Reviewed':'Pending review'}</span></div>
      ${report.reviewedAt?'':`<button class="btn outline sm" data-help-report="${report.id}">Mark reviewed</button>`}</li>`).join('')}</ul>`:
      '<p class="muted">No private-help reports yet.</p>';
    target.onclick=async event=>{
      const button=event.target.closest('[data-help-report]');
      if(!button||button.disabled)return;
      button.disabled=true;
      try{
        const response=await fetch('/auth/help/review-report',{method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({id:Number(button.dataset.helpReport)})});
        if(!response.ok)throw Error((await response.json()).error);
        $('#owner-help-report-status').textContent='Report marked reviewed.';
        loadOwnerHelpReports();
      }catch(error){$('#owner-help-report-status').textContent=error.message;button.disabled=false}
    };
  }catch{if(target.isConnected)target.textContent='Could not load reports. Reload to try again.'}
}

async function loadOwnerTeachers(){
  const target=$('#owner-teacher-roster');
  if(!target)return;
  try{
    const {teachers}=await adminRequest('admin/teachers');
    if(!target.isConnected)return;
    target.innerHTML=teachers.length?`<ul class="dashboard-results">${teachers.map(teacher=>`<li><div><strong>${safe(teacher.name)}</strong><span>${safe(teacher.subject)}</span></div><span class="pill">Activated</span></li>`).join('')}</ul>`
      :'<p class="muted">No teaching profiles have been activated yet.</p>';
  }catch{if(target.isConnected)target.textContent='Could not load activated teachers. Reload this page to try again.'}
}
function ownerInvitationStatus(invite){
  if(invite.revokedAt)return 'Revoked';
  if(invite.acceptedAt)return 'Accepted';
  return Date.parse(invite.expiresAt)<=Date.now()?'Expired':'Pending';
}
function renderOwnerInvitations(){
  const target=$('#admin-invitations');
  const term=$('#owner-invite-search').value.trim().toLowerCase();
  const status=$('#owner-invite-status').value;
  const rows=adminInvitations.filter(invite=>(status==='All'||ownerInvitationStatus(invite)===status)
    && [invite.name,invite.email,invite.subject].some(value=>value.toLowerCase().includes(term)));
  $('#owner-invite-count').textContent='Showing '+rows.length+' of '+adminInvitations.length+' recent invitations';
  target.innerHTML=rows.length?rows.map(invite=>{
    const state=ownerInvitationStatus(invite);
    const dateText=invite.acceptedAt?'Redeemed '+new Date(invite.acceptedAt).toLocaleDateString('en-NG')
      :'Expires '+new Date(invite.expiresAt).toLocaleDateString('en-NG');
    return `<article class="review">
      <div class="row spread"><strong>${safe(invite.name)} · ${safe(invite.subject)}</strong><span class="pill owner-invite-state" data-state="${state}">${state}</span></div>
      <p class="muted">${safe(invite.email)}</p><p class="notice">${safe(dateText)}</p>
      ${state==='Pending'?`<button class="btn outline sm" onclick="revokeTeacherInvite(${Number(invite.id)})">Revoke invitation</button>`:''}
    </article>`;
  }).join(''):'<p class="muted">'+(adminInvitations.length?'No matching invitations.':'No invitations yet.')+'</p>';
}
async function refreshAdmin(){
  const target=$('#admin-invitations');
  try{
    const {invitations}=await adminRequest('admin/invitations');
    if(!target.isConnected)return;
    adminInvitations=invitations;
    renderOwnerInvitations();
  }catch{
    if(target.isConnected)target.textContent='Could not load invitations. Select Refresh to try again.';
  }
}
async function createTeacherInvite(event){
  event.preventDefault();const button=$('#create-invite');button.disabled=true;
  try{
    const r=await adminRequest('admin/invitations',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:$('#teacher-name').value,email:$('#teacher-email').value,subject:$('#teacher-subject').value})});
    event.target.reset();
    const target=$('#invite-new');target.innerHTML=window.STUDYNAIJA_LOCAL?'<p><strong>Invitation created. Copy the private link below.</strong></p>':'<p><strong>Invitation created. Copy the one-time code below.</strong></p>';
    const input=document.createElement('input');input.className='input';input.readOnly=true;input.value=r.code;input.setAttribute('aria-label','One-time teacher invitation code');if(!window.STUDYNAIJA_LOCAL)target.append(input);
    const copy=document.createElement('button');copy.type='button';copy.className='btn outline sm';copy.style.marginTop='10px';copy.textContent='Copy code';copy.onclick=async()=>{try{await navigator.clipboard.writeText(r.code);copy.textContent='Copied'}catch{input.select()}};if(!window.STUDYNAIJA_LOCAL)target.append(copy);
    if(window.STUDYNAIJA_LOCAL){
      const link=document.createElement('input');link.className='input';link.readOnly=true;
      link.setAttribute('aria-label','Private teacher invitation link');
      link.value=new URL('/teacher-join?invite='+r.code,location.origin).href;
      const copyLink=document.createElement('button');copyLink.type='button';copyLink.className='btn outline sm';copyLink.textContent='Copy teacher invitation link';
      copyLink.onclick=async()=>{try{await navigator.clipboard.writeText(link.value);copyLink.textContent='Link copied'}catch{link.select()}};
      target.append(link,copyLink);
    }
    const warning=document.createElement('p');warning.className='notice';warning.textContent=window.STUDYNAIJA_LOCAL?'Share this link privately with the teacher. They must sign in with the email you invited.':'Share the code privately. It is shown only once.';target.append(warning);
    await refreshAdmin();
  }catch(err){$('#invite-new').textContent=err.message}finally{button.disabled=false}
}
async function revokeTeacherInvite(id){
  if(!confirm('Revoke this invitation? The code will stop working.'))return;
  try{await adminRequest('admin/invitations/'+id+'/revoke',{method:'POST'});await refreshAdmin()}catch(err){alert(err.message)}
}
