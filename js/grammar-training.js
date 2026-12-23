function renderGrammarTraining(container) {
  const topics = window.GRAMMAR_RULE_BANK;
  container.innerHTML = '<div class="rule-training-grid">' + topics.map(topic => {
    const saved = getSavedRunnerProgress('grammar-rule:models1:' + topic.id);
    const status = saved?.completed ? 'مكتمل' : saved ? 'قيد التدريب' : '';
    return '<article class="surface-card rounded-2xl p-4 space-y-3"><h3 class="font-bold">' +
      escapeHtml(topic.title) + '</h3><p class="text-sm">' + topic.questions.length + ' سؤالًا' +
      (status ? ' · ' + status : '') + '</p><button type="button" class="accent-btn rounded-xl px-4 py-2 text-sm font-bold" data-rule="' +
      topic.id + '"' + (topic.questions.length ? '' : ' disabled') + '>' + stepLayout.button(saved && !saved.completed ? 'resumeQuiz' : 'startQuiz') + '</button></article>';
  }).join('') + '</div>';
  for (const button of container.querySelectorAll('[data-rule]')) {
    button.onclick = () => {
      const topic = topics.find(item => item.id === button.dataset.rule);
      const config = { mode:'grammar_training', section:'grammar', sectionLabel:'تدريب القرامر',
        title:topic.title, progressKey:'grammar-rule:models1:' + topic.id, questions:pickRandomSample(topic.questions, topic.questions.length) };
      const saved = getSavedRunnerProgress(config.progressKey);
      if (saved && !saved.completed) showRunnerResumeDialog(config, saved);
      else startRunner(config);
    };
  }
}
