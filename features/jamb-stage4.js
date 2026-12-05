// Stage 4 JAMB-style CBT practice: original questions, not official UTME.
let mock=null, mockClock=null;
let mockHistory=[];
const mockStorage='studynaija-active-jamb-v1';
let preferredCombo=(()=>{try{return JSON.parse(localStorage.getItem('studynaija-jamb-combo'))||['Government','Literature','Islamic Studies']}catch{return ['Government','Literature','Islamic Studies']}})();

const mockCss=document.createElement('style');
mockCss.textContent='.qnav{display:grid;grid-template-columns:repeat(auto-fill,minmax(40px,1fr));gap:7px;margin:14px 0}.qnav button{border:1px solid #dce8e2;background:#fff;border-radius:9px;padding:10px 0;font-size:12px;font-weight:800;color:#55706b}.qnav button.current{background:#0a7358;color:white}.qnav button.done:not(.current){background:#e0f3e6;border-color:#88c4a7;color:#0c7155}.qnav button.flagged{box-shadow:inset 0 -3px #e1a035}.mocklayout{display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:18px}.mockside{align-self:start}.mocksubject{border:1px solid #dce7e1;border-radius:10px;padding:12px;margin-bottom:8px;font-weight:600;font-size:13px}.mocksubject input{margin-right:8px}.mockclock{font:800 24px Outfit;color:#0c7155}.mockclock.urgent{color:#ad443b}@media(max-width:760px){.mocklayout{grid-template-columns:1fr}.mockside{order:-1}.qnav{grid-template-columns:repeat(8,1fr)}}';document.head.append(mockCss);

const previousPage4=page;
page=function(name){
  if(mock?.active && name==='cbt'){renderMock();return;}
  if(mock?.active && name!=='cbt'){
    if(!confirm('Leave this mock? Your answers are saved here and you can resume later.'))return;
    stopClock();mock.active=false;
  }
  previousPage4(name);
};
cbt=function(){
  const saved=loadPendingMock();
  return `<h2>JAMB CBT Centre 💻</h2><p class="lead">Choose your combination and practise in a timed, JAMB-style environment.</p>
  <div class="panel"><span class="pill">STAGE 4 · PRACTICE ENGINE</span><h3 style="margin-top:15px">Select your four subjects</h3><p class="muted">Use of English is included automatically. Choose exactly three additional subjects.</p>
  <div class="mocksubject">✅ Use of English <span class="notice">(compulsory)</span></div>
  <div class="two">${['Government','Literature','Islamic Studies','Economics','Commerce'].map(s=>`<label class="mocksubject"><input type="checkbox" name="jamb-choice" value="${s}" ${preferredCombo.includes(s)?'checked':''} onchange="limitCombo(this)">${s}</label>`).join('')}</div>
  <p class="notice">The combination selector is an early sample. Confirm your intended course's current requirements with the official admissions guidance.</p>
  <div class="two" style="margin:20px 0"><div class="card"><span class="pill">QUICK PRACTICE</span><h3>16 questions</h3><p>4 questions per subject · 15-minute timer.</p><button class="btn" onclick="beginMock('quick')">Start quick practice</button></div><div class="card"><span class="pill">FOUR-SUBJECT MOCK</span><h3>32 questions</h3><p>8 questions per subject · 35-minute timer.</p><button class="btn" onclick="beginMock('full')">Start mock exam</button></div></div>
  ${saved?'<div class="panel"><h3>Continue unfinished practice</h3><p class="muted">Your previous answers were saved on this device.</p><button class="btn outline" onclick="resumeMock()">Resume practice →</button></div>':''}
  <p class="notice">These are original sample questions, not licensed JAMB past papers. Practice lengths and timers are shorter than the official examination.</p></div>
  <div class="panel"><div class="row spread"><h3>My mock history</h3><button class="btn outline sm" onclick="loadMockHistory()">Refresh history</button></div><div id="mock-history">${mockHistory.length?historyMarkup():'<p class="muted">Complete a mock to see your results here.</p>'}</div></div>`;
};
function limitCombo(changed){const picked=[...document.querySelectorAll('[name=jamb-choice]:checked')];if(picked.length>3){changed.checked=false;alert('Choose only three subjects in addition to English.')}}
function chosenCombo(){return [...document.querySelectorAll('[name=jamb-choice]:checked')].map(x=>x.value)}
function loadPendingMock(){try{return JSON.parse(localStorage.getItem(mockStorage))}catch{return null}}
function persistMock(){if(mock)try{localStorage.setItem(mockStorage,JSON.stringify(mock))}catch{}}
function clearPendingMock(){localStorage.removeItem(mockStorage)}
function stopClock(){if(mockClock){clearInterval(mockClock);mockClock=null}}
async function startTimedJambMock(mode,examYear){
  try{
    let session;
    for(const allowShort of [false,true]){
      const response=await fetch('/api/jamb/mock-sessions',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({mode,examYear,allowShort})});
      session=await response.json();
      if(current!=='cbt'||examYear!==comboYear||mock?.active)return;
      if(response.ok)break;
      if(!allowShort&&response.status===409&&Array.isArray(session.shorter)){
        const subjects=session.shorter.map(item=>item.subject+' ('+item.available+')').join(', ');
        if(!confirm('Fewer unseen questions remain in '+subjects+'. Start a '+session.total+'-question mock? Your timer starts after you confirm.'))return;
        continue;
      }
      throw Error(session.error||'Could not start this mock.');
    }
    mock={sessionId:session.id,mode:session.mode,subjects:session.subjects,examYear:session.examYear,
      questions:session.questions,answers:{},flagged:[],index:0,endAt:session.endAt,active:true};
    persistMock();
    renderMock();
  }catch(error){if(current==='cbt')alert(error.message||'Could not load the question bank.')}
}
async function resumeMock(){
  const saved=loadPendingMock();
  if(!saved)return;
  mock=saved;mock.active=true;renderMock();
}
function currentTime(){const seconds=Math.max(0,Math.ceil((mock.endAt-Date.now())/1000));return {seconds,label:String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}}
function clockTick(){if(!mock?.active)return;const time=currentTime();const el=document.getElementById('mock-clock');if(el){el.textContent=time.label;el.classList.toggle('urgent',time.seconds<120)}if(!time.seconds){stopClock();finishMock(true)}}
function renderMock(){
  if(!mock)return;if(currentTime().seconds===0){finishMock(true);return}
  const q=mock.questions[mock.index],answer=mock.answers[q.id];
  current='cbt';document.querySelectorAll('.side-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='cbt'));
  const total=mock.questions.length, answered=Object.keys(mock.answers).length;
  const last=mock.index===total-1;
  $('#view').innerHTML=`
    <div class="practice-session-header">
      <div><h2>JAMB ${mock.mode==='quick'?'quick practice':'mock exam'}</h2><p>${answered} of ${total} answered · ${mock.flagged.length} flagged</p></div>
      <div class="exam-timer"><span>Time left</span><div class="mockclock" id="mock-clock" role="timer">${currentTime().label}</div></div>
    </div>
    <div class="mocklayout exam-session-layout">
      <section class="panel exam-question" aria-labelledby="exam-question-title">
        <div class="row spread"><span class="pill">${safe(q.subject)}</span><span>Question ${mock.index+1} of ${total}</span></div>
        <h3 id="exam-question-title" tabindex="-1">${safe(q.question)}</h3>
        <div class="question-options">${examAnswers(q.options,answer,'pickMockAnswer')}</div>
        ${mock.sessionId?`<details><summary>Report a question issue</summary>
          <form onsubmit="reportMockQuestion(event)">
            <label>Reason <select class="input" name="reason"><option>Typo</option><option>Wrong answer key</option><option>Unclear question</option></select></label>
            <button class="btn outline sm" type="submit">Send report</button>
            <p role="status"></p>
          </form></details>`:''}
        <div class="row spread">
          <button class="btn outline" ${mock.index===0?'disabled':''} onclick="jumpMock(${mock.index-1})">Previous</button>
          <button class="btn outline" aria-pressed="${mock.flagged.includes(q.id)}" onclick="toggleMockFlag()">${mock.flagged.includes(q.id)?'Remove flag':'Flag for review'}</button>
          <button class="btn" onclick="${last?'finishMock(false)':'jumpMock('+(mock.index+1)+')'}">${last?'Submit exam':'Next question'}</button>
        </div>
      </section>
      <aside class="panel mockside" aria-label="Question navigation"><h3>Question map</h3><p class="notice">Green means answered. A gold outline means flagged.</p>
        <div class="qnav">${examQuestionMap(mock.questions,{index:mock.index,answered:x=>Object.hasOwn(mock.answers,x.id),flagged:x=>mock.flagged.includes(x.id),action:'jumpMock'})}</div>
        <button class="btn outline sm exam-finish" onclick="finishMock(false)">Finish and submit</button>
      </aside>
    </div>`;
  stopClock();mockClock=setInterval(clockTick,1000);
}
async function reportMockQuestion(event){
  event.preventDefault();
  const form=event.currentTarget, button=form.querySelector('button'), status=form.querySelector('[role=status]');
  button.disabled=true;
  try{
    const response=await fetch('/api/jamb/question-reports',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({sessionId:mock.sessionId,questionId:mock.questions[mock.index].id,reason:form.elements.reason.value})});
    if(!response.ok)throw Error();
    status.textContent='Report sent.';
  }catch{status.textContent='Could not send report. Try again.';button.disabled=false;}
}
function pickMockAnswer(i){const q=mock.questions[mock.index];mock.answers[q.id]=i;persistMock();renderMock();document.querySelector(`[data-exam-answer="${i}"]`)?.focus()}
function jumpMock(index){mock.index=Math.max(0,Math.min(mock.questions.length-1,index));persistMock();renderMock();document.getElementById('exam-question-title')?.focus()}
function toggleMockFlag(){const id=mock.questions[mock.index].id;mock.flagged=mock.flagged.includes(id)?mock.flagged.filter(x=>x!==id):[...mock.flagged,id];persistMock();renderMock()}
async function finishMock(expired){
  if(!mock?.active)return;
  const count=Object.keys(mock.answers).length;
  if(!expired&&count<mock.questions.length&&!confirm(`You have ${mock.questions.length-count} unanswered questions. Submit anyway?`))return;
  if(!expired&&!confirm('Submit your exam now? You cannot change answers afterwards.'))return;
  stopClock();mock.active=false;persistMock();
  const endpoint=mock.sessionId?'/api/jamb/mock-sessions/submit':'/api/jamb/submit';
  const payload=mock.sessionId?{id:mock.sessionId,answers:mock.answers}:{mode:mock.mode,subjects:mock.subjects,answers:mock.answers,examYear:mock.examYear};
  $('#view').innerHTML='<div class="panel"><h2>Checking your answers...</h2><p class="muted">Saving your scores securely.</p></div>';
  try{
    const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
    if(!response.ok)throw new Error('Submission failed');
    const result=await response.json();clearPendingMock();showMockResult(result,expired);loadMockHistory();
  }catch{
    $('#view').innerHTML=`<div class="panel"><h2>Submission not completed</h2><p class="muted">Your answers are still saved on this device. Please reconnect and try again.</p><button class="btn" onclick="retryMockSubmit()">Retry submission</button></div>`;
  }
}
function retryMockSubmit(){if(!mock)return;mock.active=true;finishMock(true)}
function showMockResult(result,expired){
  const status=expired?'Time ran out. Your answers were submitted.':'Timed practice complete.';
  const target=result.practiceTarget? ` Target ${result.practiceTarget}/400 ${result.practiceScore>=result.practiceTarget?'met':'missed'}.`:'';
  const subtitle=result.practiceScore===undefined?status:`Practice score: ${result.practiceScore}/400.${target} ${status}`;
  showExamResults({...result,title:'JAMB practice results',subtitle,returnPage:'cbt'});
}
function historyMarkup(){return mockHistory.map(x=>`<div class="review row spread"><div><b>${x.mode==='quick'?'Quick practice':'Four-subject mock'}</b><span class="notice">${(x.examYear?x.examYear+' · ':'Legacy year unspecified · ')+safe(x.subjects.join(', '))} · ${safe(x.date)}</span></div><span class="pill">${x.score}%</span></div>`).join('')}
async function loadMockHistory(){try{const r=await fetch('/api/jamb/history',{cache:'no-store'});if(!r.ok)throw new Error();mockHistory=(await r.json()).attempts;const panel=document.getElementById('mock-history');if(panel)panel.innerHTML=mockHistory.length?historyMarkup():'<p class="muted">No mock examinations yet.</p>'}catch{const panel=document.getElementById('mock-history');if(panel)panel.innerHTML='<p class="notice">Unable to load history. Sign in and try again.</p>'}}
const refreshCloudStage4=refreshCloud;
refreshCloud=async function(){await refreshCloudStage4();if(cloudReady)loadMockHistory()};
