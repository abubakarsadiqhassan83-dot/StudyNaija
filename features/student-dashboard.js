const dashboardPaths = [
  {name:'JAMB', page:'cbt', title:'Timed CBT', detail:'Choose a combination and practise under timed conditions.'},
  {name:'WAEC', page:'waec', title:'Objectives and essays', detail:'Review objective answers and practise writing with a checklist.'},
  {name:'NECO', page:'neco', title:'Objectives and essays', detail:'Practise questions and keep your NECO results and drafts together.'}
];

dashboard = function () {
  const firstName=data.name.trim().split(/\s+/)[0];
  const hasProfile=data.subjects.length>0;
  const recentLesson=hasProfile?getDashboardRecentLesson():undefined;
  const primaryAction=recentLesson?'resumeDashboardLesson()':hasProfile?"page('study')":"page('profile')";
  const primaryLabel=recentLesson?'Continue studying':hasProfile?'Open Study Centre':'Set up my profile';
  return `<div class="student-dashboard">
    <section class="dashboard-intro" aria-labelledby="student-home-title">
      <div><h2 id="student-home-title">Welcome${firstName?', '+safe(firstName):''}</h2>
        <p>${recentLesson?`Last opened: <strong>${safe(recentLesson.title)}</strong> · ${safe(recentLesson.subject)}`:hasProfile?'Open an exam or pick up a lesson in the Study Centre.':'Choose your exam and subjects in My Profile when you’re ready.'}</p></div>
      <button class="btn" onclick="${primaryAction}">${primaryLabel} <span aria-hidden="true">→</span></button>
    </section>
    ${window.STUDYNAIJA_LOCAL?'<section class="dashboard-practice-access" id="dashboard-practice-access" aria-label="JAMB countdown and practice access" hidden></section><div id="dashboard-jamb-guide" hidden></div>':''}
    <section aria-labelledby="dashboard-exams">
      <h3 id="dashboard-exams">Start exam practice</h3>
      <div class="dashboard-paths">${dashboardPaths.map(path=>`
        <button class="dashboard-path" onclick="page('${path.page}')">
          <span class="dashboard-board">${path.name}</span>
          <strong>${path.title}</strong><span class="dashboard-detail">${path.detail}</span>
          <span class="dashboard-link">Open ${path.name} <span aria-hidden="true">→</span></span>
        </button>`).join('')}</div>
    </section>
    <div class="dashboard-lower">
      <section class="panel dashboard-history" aria-labelledby="dashboard-recent-title">
        <div class="row spread dashboard-section-head"><h3 id="dashboard-recent-title">Recent exam results</h3>
          <button class="btn outline sm" onclick="page('progress')">View progress</button></div>
        <label class="dashboard-result-filter">Filter by exam
          <select class="input" id="dashboard-result-board" disabled>
            <option value="all">All exams</option>${dashboardPaths.map(({name})=>`<option>${name}</option>`).join('')}
          </select>
        </label>
        <div id="dashboard-recent" aria-live="polite"><p class="muted">Loading results…</p></div>
      </section>
      <section class="panel dashboard-shortcuts" aria-labelledby="dashboard-tools">
        <h3 id="dashboard-tools">Your study space</h3>
        <button class="btn outline" onclick="page('notes')">My notes <span aria-hidden="true">→</span></button>
        <button class="btn outline" onclick="page('live-classes')">Live classes <span aria-hidden="true">→</span></button>
        ${window.STUDYNAIJA_LOCAL?`<a class="btn outline" href="/help">Ask for help <span aria-hidden="true">→</span></a>`:''}
        <button class="btn outline" onclick="page('profile')">My profile <span aria-hidden="true">→</span></button>
      </section>
    </div>
    <details class="panel study-pass">
      <summary>Study Pass <span class="pill" id="dashboard-pass-status">${window.STUDYNAIJA_LOCAL?'Checking access…':'Coming soon'}</span></summary>
      <p class="pass-price"><strong>₦100</strong> for 24 hours of premium practice</p>
      <p class="muted">One payment per pass. Your pass won’t renew automatically.</p>
      ${window.STUDYNAIJA_LOCAL?`<p id="dashboard-pass-message" role="status">The Owner can activate a free 24-hour test pass. Online checkout is unavailable.</p>
        <button class="btn outline sm" type="button" onclick="loadDashboardPracticeAccess($('#dashboard-practice-access'))">Refresh pass status</button>`:''}
    </details>
  </div>`;
};

function getDashboardRecentLesson(){
  for(const id of data.recentStudyTopics||[]){
    const lesson=catalog.find(topic=>topic.id===id);
    if(lesson)return lesson;
  }
}

function resumeDashboardLesson(){
  const lesson=getDashboardRecentLesson();
  page('study');
  if(lesson)openTopic(lesson.id);
}

async function fetchStudentExamHistory(){
  const histories=await Promise.all(['/api/jamb/history','/api/school/history'].map(async path=>{
    const response=await fetch(path,{cache:'no-store'});
    if(!response.ok)throw Error('History unavailable');
    return (await response.json()).attempts;
  }));
  return [
    ...histories[0].map(attempt=>({...attempt,board:'JAMB',subject:attempt.mode==='quick'?'Quick practice':'Four-subject mock'})),
    ...histories[1]
  ].sort((a,b)=>b.date.localeCompare(a.date));
}

async function loadDashboardResults(target, boardSelect) {
  try {
    const attempts=await fetchStudentExamHistory();
    if(!target.isConnected) return;
    if(!attempts.length){
      target.innerHTML='<p class="muted">Your results will appear here after you finish an exam practice session.</p>';
      return;
    }
    const render=()=>{
      const board=boardSelect.value;
      const rows=attempts.filter(attempt=>board==='all'||attempt.board===board).slice(0,5);
      target.innerHTML=rows.length?`<ul class="dashboard-results">${rows.map(attempt=>`
        <li><div><strong>${safe(attempt.board)}</strong><span>${safe(attempt.subject)} · ${safe(attempt.date.slice(0,10))}</span>${Number.isInteger(attempt.correct)&&Number.isInteger(attempt.total)&&attempt.total>0?`<span>${attempt.correct} of ${attempt.total} correct</span>`:''}</div><strong class="dashboard-score">${Number(attempt.score)}%</strong></li>`).join('')}</ul>`
        :`<p class="muted">No completed ${safe(board)} practice sessions yet.</p>`;
    };
    boardSelect.disabled=false;
    boardSelect.addEventListener('change',render);
    render();
  } catch {
    if(target.isConnected) target.innerHTML='<p class="muted">Results are temporarily unavailable.</p><button class="btn outline sm" type="button" onclick="page(\'dashboard\')">Try again</button>';
  }
}

async function loadDashboardJambGuide(target){
  try{
    const response=await fetch('/api/jamb/guide',{cache:'no-store'});
    if(!response.ok)return;
    const {guide}=await response.json();
    if(!target.isConnected||!guide)return;
    const steps=guide.checklist.split(/\r?\n/).map(step=>step.trim()).filter(Boolean);
    target.innerHTML=`<details class="panel study-pass">
      <summary>${safe(guide.title)}</summary>
      ${steps.length?`<ol>${steps.map(step=>`<li>${safe(step)}</li>`).join('')}</ol>`:''}
      <div class="row">
        <a class="btn" href="https://www.youtube.com/watch?v=${encodeURIComponent(guide.videoId)}" target="_blank" rel="noopener noreferrer">Watch video on YouTube</a>
        <a class="btn outline" href="https://efacility.jamb.gov.ng/" target="_blank" rel="noopener noreferrer">Open JAMB e-Facility</a>
      </div>
    </details>`;
    target.hidden=false;
  }catch{
    // Guide availability should not interrupt exam practice.
  }
}

async function loadDashboardPracticeAccess(target){
  try{
    const response=await fetch('/api/study-pass',{cache:'no-store'});
    if(!response.ok)return;
    const {expiresAt,used,jambDate}=await response.json();
    if(!target.isConnected)return;
    const nigeriaDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const days=jambDate?Math.round((Date.parse(jambDate)-Date.parse(nigeriaDate))/86400000):null;
    const expiry=expiresAt?new Intl.DateTimeFormat('en-NG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'}).format(expiresAt):null;
    $('#dashboard-pass-status').textContent=expiry?'Active':'Inactive';
    $('#dashboard-pass-message').textContent=expiry
      ? 'Your test pass unlocks premium practice until '+expiry+' WAT.'
      : 'The Owner can activate a free 24-hour test pass. Online checkout is unavailable.';
    target.innerHTML=`<div><h3>JAMB countdown</h3><p>${days===null?'Exam date pending':days>0?`<strong>${days} ${days===1?'day':'days'}</strong> until UTME begins`:days===0?'UTME begins today':'UTME start date has passed'}</p></div>
      <div><h3>${expiry?'Practice access':'Free sessions left today'}</h3>${expiry?`<p>Test pass active until ${safe(expiry)} WAT</p>`:
      `<ul class="dashboard-access-counts">${['JAMB','WAEC','NECO'].map(board=>`<li>${board} <strong>${used.includes(board)?'0':'1'}</strong></li>`).join('')}</ul>
      <p>Welcome mock ${used.includes('full')?'used':'available'}</p>`}</div>`;
    target.hidden=false;
  }catch{
    if(target.isConnected)$('#dashboard-pass-status').textContent='Status unavailable';
  }
}

const dashboardPreviousPage=page;
page=function (name) {
  dashboardPreviousPage(name);
  if(name==='progress'){
    const target=$('#progress-results'), board=$('#progress-board');
    if(target&&board)loadStudentProgress(target,board);
  }
  if(name==='dashboard'){
    const guide=$('#dashboard-jamb-guide');
    if(guide)loadDashboardJambGuide(guide);
    const access=$('#dashboard-practice-access');
    if(access)loadDashboardPracticeAccess(access);
    const target=$('#dashboard-recent'), board=$('#dashboard-result-board');
    if(target&&board)loadDashboardResults(target,board);
  }
};

async function openLocalStudentDashboard() {
  const app=$('#app');
  $('#landing').style.display='none';
  app.classList.add('active','dashboard-loading');
  document.body.classList.add('local-student');
  current='dashboard';
  data.name='';
  data.attempts=[];
  $('#view').innerHTML='<p role="status">Loading your study space…</p>';
  await refreshCloud();
  app.classList.remove('dashboard-loading');
  if(!cloudReady){
    $('#view').innerHTML='<p role="alert">Your study space could not load.</p><button class="btn" onclick="openLocalStudentDashboard()">Try again</button>';
  } else if(!data.name && current==='dashboard'){
    page('profile');
  }
  loadAdminRole();
}

function renderStudentProgress(){
  const quizzes=data.topicResults||[];
  const lessons=(data.studiedTopics||[]).length;
  return `<div class="practice-heading"><h2>My progress</h2><p class="lead">Review your exam practice and see what you’ve studied.</p></div>
    <section class="panel progress-section" aria-labelledby="progress-exams">
      <div class="row spread"><h3 id="progress-exams">Exam practice history</h3>
        <label for="progress-board">Exam <select class="input" id="progress-board"><option value="all">All exams</option><option>JAMB</option><option>WAEC</option><option>NECO</option></select></label>
      </div>
      <div id="progress-results" aria-live="polite"><p class="muted">Loading results…</p></div>
    </section>
    <section class="panel progress-section" aria-labelledby="progress-study">
      <h3 id="progress-study">Study Centre activity</h3>
      <p class="muted">Lesson and topic quiz activity is saved in this browser.</p>
      <div class="two">
        <div class="metric"><small>Lessons opened</small><strong>${lessons}</strong></div>
        <div class="metric"><small>Topic quizzes completed</small><strong>${quizzes.length}</strong></div>
      </div>
      ${quizzes.length?`<h4>Recent topic quizzes</h4><ul class="dashboard-results">${quizzes.slice(0,5).map(quiz=>{
        const topic=catalog.find(lesson=>lesson.id===quiz.id);
        return `<li><span>${safe(topic?.title||'Topic quiz')}</span><strong>${Number(quiz.correct)} / ${Number(quiz.total)}</strong></li>`;
      }).join('')}</ul>`:'<p class="muted">Your topic quiz results will appear here after you finish a quiz.</p>'}
      <button class="btn outline" onclick="page('study')">Open Study Centre</button>
    </section>`;
}

async function loadStudentProgress(target, boardSelect){
  try{
    const attempts=await fetchStudentExamHistory();
    if(!target.isConnected)return;
    const render=()=>{
      const board=boardSelect.value;
      const rows=attempts.filter(attempt=>board==='all'||attempt.board===board).slice(0,15);
      target.innerHTML=rows.length?`<ul class="dashboard-results progress-results">${rows.map(attempt=>`
        <li><div><strong>${safe(attempt.board)} · ${safe(attempt.subject)}</strong><span>${safe(attempt.date.slice(0,10))} · ${Number(attempt.correct)} of ${Number(attempt.total)} correct</span></div><strong>${Number(attempt.score)}%</strong></li>`).join('')}</ul>`
        :'<p class="muted">No completed practice sessions for this selection yet.</p>';
    };
    boardSelect.addEventListener('change',render);
    render();
  }catch{
    if(target.isConnected)target.innerHTML='<p class="muted">Exam history is temporarily unavailable.</p><button class="btn outline sm" onclick="page(\'progress\')">Try again</button>';
  }
}

progress=renderStudentProgress;

if(window.STUDYNAIJA_LOCAL && !window.STUDYNAIJA_ADMIN_ENTRY){
  openLocalStudentDashboard();
}

function setupStudentMenu(){
  const sidebar=$('#student-sidebar'), toggle=$('.student-menu-button'), backdrop=$('.student-menu-backdrop');
  if(!sidebar||!toggle||!backdrop||window.STUDYNAIJA_ADMIN_ENTRY)return;
  const close=$('.student-menu-close'), mobile=matchMedia('(max-width: 900px)');
  const open=()=>toggle.getAttribute('aria-expanded')==='true';
  const setOpen=(show,returnFocus=false)=>{
    toggle.setAttribute('aria-expanded',String(show));
    sidebar.classList.toggle('drawer-open',show);
    backdrop.hidden=!show;
    sidebar.inert=mobile.matches&&!show;
    document.body.classList.toggle('student-menu-open',show&&mobile.matches);
    if(show)close.focus();
    else if(returnFocus&&mobile.matches)toggle.focus();
  };
  const syncActive=()=>sidebar.querySelectorAll('[data-page]').forEach(link=>{
    if(link.classList.contains('active'))link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  new MutationObserver(syncActive).observe(sidebar,{subtree:true,attributes:true,attributeFilter:['class']});
  syncActive();
  toggle.onclick=()=>setOpen(!open(),open());
  close.onclick=()=>setOpen(false,true);
  backdrop.onclick=()=>setOpen(false,true);
  mobile.addEventListener('change',()=>setOpen(false));
  sidebar.addEventListener('click',event=>{
    if(mobile.matches&&open()&&event.target.closest('.side-link'))setOpen(false,true);
  });
  document.addEventListener('keydown',event=>{
    if(!mobile.matches||!open())return;
    if(event.key==='Escape'){event.preventDefault();setOpen(false,true)}
    if(event.key!=='Tab')return;
    const links=[...sidebar.querySelectorAll('button:not(:disabled)')];
    if(event.shiftKey&&document.activeElement===links[0]){
      event.preventDefault();links.at(-1).focus();
    }else if(!event.shiftKey&&document.activeElement===links.at(-1)){
      event.preventDefault();links[0].focus();
    }
  });
  setOpen(false);
}
setupStudentMenu();
