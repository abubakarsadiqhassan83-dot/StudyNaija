// JAMB subject catalogue and single annual combination change.
const approvedJambSubjects=['Agriculture','Arabic','Art','Biology','Chemistry','Christian Religious Studies','Commerce','Economics','French','Geography','Government','Hausa','History','Home Economics','Igbo','Islamic Studies','Literature in English','Mathematics','Music','Physics','Principles of Accounts','Yoruba','Computer Studies','Physical and Health Education'];
const jambPracticeSubjects=new Set(['Government','Literature in English','Islamic Studies','Economics','Commerce','Mathematics','Biology','Chemistry','Physics']);
let comboYear=new Date().getFullYear()+1,comboRecord=null,comboLoadedYear=null,comboLoadPending=false;
const bankSubjectName={'Literature in English':'Literature'};

function updateJambSelection(changed) {
  limitCombo(changed);
  const summary=document.getElementById('jamb-practice-subjects');
  if(summary) summary.textContent=['Use of English', ...chosenCombo()].join(', ');
}
function setComboYear(year){comboYear=Number(year);comboRecord=null;comboLoadedYear=null;page('cbt')}
async function fetchCombo(force=false){
  if(comboLoadPending||(!force&&comboLoadedYear===comboYear))return;
  comboLoadPending=true;
  const requestedYear=comboYear;
  try{
    const res=await fetch('/api/jamb/combination?year='+requestedYear,{cache:'no-store'});
    if(!res.ok)throw Error('Unable to load combination');
    const record=await res.json();if(requestedYear!==comboYear)return;comboRecord=record;comboLoadedYear=requestedYear;
    if(current==='cbt'&&!mock?.active)$('#view').innerHTML=cbt();
  }catch{comboRecord=null;comboLoadedYear=null}
  finally{comboLoadPending=false;if(requestedYear!==comboYear&&current==='cbt')fetchCombo()}
}
cbt=function(){
  if(comboLoadedYear!==comboYear&&!comboLoadPending)setTimeout(()=>fetchCombo(),0);
  const selected=comboRecord?.subjects?comboRecord.subjects.slice(1):preferredCombo.map(x=>x==='Literature'?'Literature in English':x);
  const chosen=selected.length===3?selected:['Government','Literature in English','Islamic Studies'];
  const used=comboRecord?.changesUsed===1;
  const saved=loadPendingMock();
  const years=Array.from({length:4},(_,i)=>new Date().getFullYear()+i);
  return `<div class="practice-heading"><h2>JAMB CBT</h2><p class="lead">Build your four-subject combination and practise with a timer.</p></div>
    <section class="panel practice-setup" aria-labelledby="jamb-session-heading">
      <div class="row spread"><h3 id="jamb-session-heading">Choose a session</h3><a class="btn outline sm" href="#jamb-combination">Edit subjects</a></div>
      <div class="row"><button class="btn outline sm" onclick="openExtraPractice('JAMB')">Extra practice</button><button class="btn outline sm" onclick="openJambMistakes()">Review mistakes</button></div>
      <p class="practice-selection"><strong>Current selection:</strong> <span id="jamb-practice-subjects" aria-live="polite">Use of English, ${chosen.map(safe).join(', ')}</span></p>
      <div class="two practice-modes">
        <div class="card"><h4>Quick practice</h4><p>16 questions · timed</p><button class="btn" onclick="beginMock('quick')">Start quick practice</button></div>
        <div class="card"><h4>Four-subject mock</h4><p>32 questions · timed</p><button class="btn" onclick="beginMock('full')">Start mock</button></div>
        <div class="card"><h4>Full UTME simulation</h4><p>180 questions · 2 hours · practice score out of 400</p><button class="btn" onclick="beginMock('utme')">Start full simulation</button></div>
      </div>
      ${saved?'<p><button class="btn outline" onclick="resumeMock()">Resume unfinished mock</button></p>':''}
    </section>
    <div class="panel" id="jamb-combination"><div class="row spread"><h3>Your examination combination</h3><span class="pill">${comboRecord?.subjects?used?'Change used':'1 change available':'First selection available'}</span></div>
    <div class="field"><label for="exam-year">Examination year</label><select class="input" id="exam-year" onchange="setComboYear(this.value)">${years.map(y=>`<option value="${y}" ${comboYear===y?'selected':''}>${y}</option>`).join('')}</select></div>
    <p class="notice">Use of English is compulsory. Choose exactly three more subjects from the catalogue.</p>
    <div class="mocksubject">✅ Use of English</div><div class="two exam-subject-grid">${approvedJambSubjects.map(s=>`<label class="mocksubject"><input type="checkbox" name="jamb-choice" value="${safe(s)}" ${chosen.includes(s)?'checked':''} ${used?'disabled':''} onchange="updateJambSelection(this)">${safe(s)} ${jambPracticeSubjects.has(s)?'<span class="pill">CBT available</span>':'<span class="notice">Bank pending</span>'}</label>`).join('')}</div>
    <div class="row" style="margin-top:15px"><button class="btn" ${used?'disabled':''} onclick="saveJambCombo()">${comboRecord?.subjects?'Save one-time change':'Save combination'}</button><span class="notice" id="combo-status">${used?'This combination is locked for '+comboYear+'.':'Changing a saved combination uses your one annual change.'}</span></div>
    <p class="notice">Subject choices are for StudyNaija practice, not an official JAMB registration or correction. Catalogue based on the 2026 JAMB manual; future-year changes are not yet verified. Verify course-specific combinations through <a href="https://ibass.jamb.gov.ng/" target="_blank" rel="noopener">JAMB IBASS</a>.</p></div>
<div class="panel"><div class="row spread"><h3>Previous mock results</h3><button class="btn outline sm" onclick="loadMockHistory()">Refresh</button></div><div id="mock-history">${mockHistory.length?historyMarkup():'<p class="muted">No results loaded yet.</p>'}</div></div>`;
};
async function saveJambCombo(){
  const selected=chosenCombo();
  if(selected.length!==3){alert('Select exactly three subjects besides English.');return false}
  if(comboLoadedYear!==comboYear)await fetchCombo(true);
  if(comboLoadedYear!==comboYear){alert('Load the saved combination before changing it. Please retry.');return false}
  const updated=['Use of English',...selected];
  if(comboRecord?.subjects&&JSON.stringify([...updated].sort())===JSON.stringify([...comboRecord.subjects].sort()))return true;
  if(comboRecord?.changesUsed===1){alert('Your combination is locked for this year.');return false}
  if(comboRecord?.subjects&&!confirm('This will use your only combination change for '+comboYear+'. Continue?'))return false;
  try{
    const res=await fetch('/api/jamb/combination',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({year:comboYear,subjects:updated})});
    const result=await res.json();
    if(!res.ok){alert(result.error||'Could not save your combination.');await fetchCombo(true);return false}
    comboRecord=result;comboLoadedYear=comboYear;
    preferredCombo=selected.map(s=>bankSubjectName[s]||s);
    localStorage.setItem('studynaija-jamb-combo',JSON.stringify(preferredCombo));
    if(current==='cbt')$('#view').innerHTML=cbt();
    return true;
  }catch{alert('Please check your connection. Changes were not confirmed.');return false}
}
let timedMockStarting=false;
function beginMock(mode){
  if(timedMockStarting||mock?.active)return;
  timedMockStarting=true;
  const year=comboYear;
  return (async ()=>{
    try{
      const okay=await saveJambCombo();
      if(okay&&current==='cbt'&&year===comboYear)await startTimedJambMock(mode,year);
    }finally{timedMockStarting=false}
  })();
}
