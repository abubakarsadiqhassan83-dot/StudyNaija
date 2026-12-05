function examAnswers(options, selected, action) {
  return options.map((option, index) => `
    <button type="button" class="option ${selected===index?'selected':''}" aria-pressed="${selected===index}"
      data-exam-answer="${index}" onclick="${action}(${index})">
      <strong class="exam-answer-letter">${'ABCD'[index]}</strong><span>${safe(option)}</span>
    </button>`).join('');
}

function examQuestionMap(questions, {index, answered, flagged = () => false, action}) {
  return questions.map((question, i) => {
    const done=answered(question,i), flag=flagged(question);
    const label=`Question ${i+1}, ${done?'answered':'unanswered'}${flag?', flagged':''}`;
    return `<button type="button" class="${i===index?'current':''} ${done?'done':''} ${flag?'flagged':''}"
      aria-label="${label}" ${i===index?'aria-current="step"':''} onclick="${action}(${i})">${i+1}</button>`;
  }).join('');
}

// Exam score and answer review shared by all three boards.
function showExamResults({title, subtitle, percent, correct, total, review, breakdown, returnPage}) {
  const unanswered=review.filter(question=>question.yourAnswer===null).length;
  const incorrect=total-correct-unanswered;
  const subjectScores=breakdown ? `<section class="panel" aria-labelledby="subject-scores-title">
    <h3 id="subject-scores-title">Scores by subject</h3>
    <div class="exam-subject-scores">${Object.entries(breakdown).map(([subject,score])=>`
      <div class="metric"><b>${safe(subject)}</b><strong>${score.percent}%</strong><small>${score.correct} of ${score.total} correct</small></div>`).join('')}</div>
  </section>` : '';

  $('#view').innerHTML=`
    <section class="panel exam-summary" aria-labelledby="exam-result-title">
      <div class="exam-summary-main"><div><h2 id="exam-result-title" tabindex="-1">${safe(title)}</h2><p>${safe(subtitle)}</p></div>
        <div class="exam-result-number"><strong>${percent}%</strong><span>${correct} of ${total} correct</span></div></div>
      <div class="exam-result-totals"><span><strong>${correct}</strong> Correct</span><span><strong>${incorrect}</strong> Incorrect</span><span><strong>${unanswered}</strong> Unanswered</span></div>
      <div class="row"><button class="btn" onclick="page('${returnPage}')">Practise again</button><button class="btn outline" onclick="page('dashboard')">Back to dashboard</button></div>
    </section>
    ${subjectScores}
    <section class="panel" aria-labelledby="exam-review-title">
      <div class="row spread"><h3 id="exam-review-title">Answer review</h3>
        <label for="exam-review-filter">Show <select class="input" id="exam-review-filter" aria-controls="exam-review-items"><option value="all">All questions</option><option value="needs-review">Questions to revisit</option></select></label>
      </div>
      <p class="muted">Open a question to read the explanation.</p>
      <p id="exam-review-count" class="notice" role="status"></p>
      <div id="exam-review-items">${review.map((question,index)=>{
        const blank=question.yourAnswer===null;
        const right=question.yourAnswer===question.correctAnswer;
        const status=blank?'Unanswered':right?'Correct':'Incorrect';
        return `<details class="exam-review-item" data-correct="${right}">
          <summary><span class="exam-review-question">${index+1}. ${safe(question.question)}</span><span class="exam-review-status" data-status="${status}">${status}</span></summary>
          <div class="exam-review-detail">
            ${question.subject?`<p class="notice">${safe(question.subject)}</p>`:''}
            <p><strong>Your answer:</strong> ${blank?'Unanswered':safe(question.options[question.yourAnswer])}</p>
            <p><strong>Correct answer:</strong> ${safe(question.options[question.correctAnswer])}</p>
            <p class="muted">${safe(question.explanation)}</p>
          </div>
        </details>`;
      }).join('')}</div>
    </section>`;
  const filter=document.getElementById('exam-review-filter');
  filter.addEventListener('change',()=>{
    const revisiting=filter.value==='needs-review';
    document.querySelectorAll('#exam-review-items [data-correct="true"]').forEach(item=>{item.hidden=revisiting});
    const count=incorrect+unanswered;
    document.getElementById('exam-review-count').textContent=revisiting
      ? count? `Showing ${count} of ${total} questions.` : 'You answered every question correctly.'
      : `Showing all ${total} questions.`;
  });
  document.getElementById('exam-result-title').focus();
}
