function renderGrammarTraining(container) {
  const topics = window.GRAMMAR_RULE_BANK, setup = trainingSetup('grammar');
  container.innerHTML = fullTrainingCard('grammar') + trainingBar('grammar') + '<div class="rule-training-grid">' + topics.map(topic => {
    const key = ruleKey(topic.id, setup.from), saved = getSavedRunnerProgress(key), all = rulePool(topic, setup.from).length, some = Math.min(setup.count || all, all);
    const done = !saved && state.completedQuizzes.includes(key), status = saved ? 'قيد التدريب' : done ? 'مكتمل' : '';
    return '<article class="surface-card rounded-2xl p-4 space-y-3" data-completed-lesson="' + Number(done) + '"><h3 class="font-bold">' +
      escapeHtml(topic.title) + '</h3><p class="text-sm">' + readingCount(some) + (some < all ? ' من ' + all : '') +
      (status ? ' · ' + status : '') + '</p><button type="button" class="accent-btn rounded-xl px-4 py-2 text-sm font-bold" data-rule="' +
      topic.id + '"' + (all ? '' : ' disabled') + '>' + stepLayout.button(saved && !saved.completed ? 'resumeQuiz' : 'startQuiz') + '</button></article>';
  }).join('') + '</div>';
  bindTrainingBar(container, 'grammar', renderGrammarTraining);
  for (const button of container.querySelectorAll('[data-rule]')) {
    button.onclick = () => {
      const topic = topics.find(item => item.id === button.dataset.rule);
      openTraining({ mode:'grammar_training', section:'grammar', sectionLabel:'تدريب القرامر', title:topic.title, progressKey:ruleKey(topic.id, setup.from) },
        rulePool(topic, setup.from), () => ({ questions: ruleSample(topic, setup), late: setup.late }));
    };
  }
}
