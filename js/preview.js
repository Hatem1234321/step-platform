(() => {
 if (!['127.0.0.1:8855','127.0.0.1:8865'].includes(location.host) || parent===window) return;
 window.stepPreview=true;
 const origin='http://127.0.0.1:'+(Number(location.port)-1);
 let initialized=false, picking=false, enabled=false, hover;
 const copy={
  loginTitle:'[data-brand-login]',brand:':has(> [data-platform-beta])',
  log:'#emailTabLogin',signup:'#emailTabSignup',guest:'#continueAsGuestBtn',onboard:'#profileSetupStep h2',
  planTitle:'#view-plan h1',myUnits:'[data-units-view="plan"]',allUnits:'[data-units-view="all"]',
  errorsTitle:'#view-mistakes h1',settingsTitle:'#view-settings h1',faqTitle:'#view-faq h1',faqBody:'#view-faq p',
  mockTitle:'#view-mocks h1',bank:'#view-hassani h2',sectionQuiz:'#hassaniStartSectionQuizBtn',modelQuiz:'[data-hassani-quiz-btn]',
  intro:':has(> #activePlanSubtitle)',today:'[data-layout-part="home.tasks"] h2 + p',
  clock:'.practice-clock',jump:'.practice [onclick="practiceJump()"]',exit:'.practice #runnerSaveExitBtn',
  prev:'.practice #runnerPrevBtn',reportSite:'.step-support .step-report',reportQuestion:'.step-report'
 };
 function targets(node){
  const hits=[];
  const action=node.closest('button,a')?.querySelector('[data-step-action]');
  if(action)hits.push({key:'actions.'+action.dataset.stepAction,el:action.closest('button,a')});
  for(let el=node;el && el!==document.body;el=el.parentElement){
   const add=key=>hits.push({key,el});
   if(el.matches('.practice #runnerNextBtn'))add('copy.'+(el.textContent===stepLayout.text('copy','skip')?'skip':'next'));
   for(const [k,selector] of Object.entries(copy)){
    if(el.matches(selector)){add('copy.'+k);break}
   }
   if(el.dataset.supportText)add('copy.'+el.dataset.supportText);
   if(el.id==='runnerPieceTitle'&&el.dataset.passageId)add('@passage');
   if(el.dataset.nav)add('nav.'+el.dataset.nav);
   if(el.matches('#dashboardQuickActionsRow button')){
    if(el.getAttribute('onclick')?.includes('plan'))add('shortcuts.learn');
    if(el.getAttribute('onclick')?.includes('mistakes'))add('shortcuts.errors')
   }else if(el.dataset.layoutPart)add(el.dataset.layoutPart);
   if(el.matches('[data-lesson-card]'))add('@lesson');
   if(el.matches('[data-hassani-card]'))add('@model');
   if(el.matches('#runnerQuestionStage'))add('@question');
  }
  return hits
 }
 const css=document.createElement('style');
 css.textContent='[data-pick-hover]{outline:3px solid #2dd4bf!important;outline-offset:-3px;cursor:crosshair!important}';
 document.head.append(css);
 function clear(){hover?.removeAttribute('data-pick-hover');hover=null}
 window.addEventListener('pointermove',e=>{
  clear();
  if(enabled&&(e.shiftKey||picking)){
   hover=targets(e.target)[0]?.el||e.target;
   hover?.setAttribute('data-pick-hover','')
  }
 },true);
 window.addEventListener('blur',clear);
 window.addEventListener('keyup',e=>{if(e.key==='Shift')clear()});
 function capture(e){
  if(!enabled||!(e.shiftKey||picking))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.type!=='click'&&!(e.type==='pointerdown'&&e.target.closest('button:disabled')))return;
  const hits=targets(e.target);
  const node=document.caretPositionFromPoint?.(e.clientX,e.clientY)?.offsetNode||document.caretRangeFromPoint?.(e.clientX,e.clientY)?.startContainer;
  const picked=node?.nodeType===3&&e.target.contains(node)?node:[...e.target.childNodes].find(n=>n.nodeType===3&&n.data.trim());
  const phrase=stepLayout.phrase(picked)||stepLayout.attrs.map(a=>stepLayout.attribute(e.target,a)).find(Boolean);
  if(phrase){
   const secondary=hits.length && !phrase.attr && e.target.id!=='daysRemainingLabel' &&
    !(hits[0].key==='home.tasks'&&!e.target.closest('h2')) &&
    !(hits[0].key==='home.welcome'&&!e.target.closest('#greetingTitle')) &&
    !e.target.closest('.step-faq-category');
   if(secondary)hits.push({key:'@phrase'});else hits.unshift({key:'@phrase'})
  }
  clear();picking=false;
  const q=runnerSession?.questions?.[runnerSession.mockReviewQueue?.[runnerSession.mockReviewCursor||0]??runnerSession.currentIndex];
  if(q?.passageId&&hits.some(h=>h.key==='@question'))hits.push({key:'@passage'});
  parent.postMessage({type:'step-picked',phrase,keys:hits.map(h=>h.key),
   lesson:e.target.closest('[data-lesson-card]')?.dataset.lessonCard,
   model:e.target.closest('[data-hassani-card]')?.dataset.hassaniCard,
   practice:q&&!q.ref&&/^(rule-|freq-)/.test(q.id)?{id:q.id,prompt:q.prompt,options:q.options,correctIndex:q.correctIndex,explanation:q.explanation}:null,
   passage:q?.passageId,question:q?.ref||q?.originalQuestionId||q?.id},origin)
 }
 for(const type of ['pointerdown','mousedown','click'])window.addEventListener(type,capture,true);

 // Reconstruct the location in the isolated preview. Never navigate to a URL supplied by a report.
 function findQuestion(p){
  if(!p.question_id)return;
  const models=[...Object.values(window.HASSANI_MODELS_DATA).flat(),...Object.values(getSafeUnits()).flat(),{id:'simulator-bank',title:'بنك المحاكي',questions:window.SIMULATOR_BANK||[]},...window.GRAMMAR_RULE_BANK,...window.READING_SKILL_BANK];
  const candidates=[];
  for(const m of models){
   for(const q of m.questions||[]){
    if(String(q.id)!==p.question_id && String(q.originalQuestionId||'')!==p.question_id)continue;
    candidates.push({q,m})
   }
  }
  const exact=candidates.filter(({q,m})=>p.model_id&&[q.modelId,m.id,'unit:'+m.id,'hassani-'+m.section+'-'+m.number].includes(p.model_id));
  const choices=exact.length?exact:candidates;
  if(choices.length===1)return choices[0];
  const byText=choices.filter(({q})=>p.prompt&&q.prompt===p.prompt);
  if(byText.length===1)return byText[0]
 }
 function showReportedPlace(p){
  const status=message=>parent.postMessage({type:'report-shown',status:message},origin);
  let route={};
  try{const data=JSON.parse(p.origin);if(data&&typeof data==='object')route=data}catch{}
  const nav=window.STEP_LAYOUT_DEFAULTS.nav;
  const aliases={'الخطة والدروس':'plan','الملف الشخصي':'profile','الاختبار المحاكي':'mocks','الدخول وإعداد الحساب':'login'};
  function legacy(name){
   return Object.keys(nav).find(k=>nav[k]===name||stepLayout.text('nav',k)===name)||
      (Object.hasOwn(aliases,name)?aliases[name]:null)
  }
  const place=legacy(String(p.location||'').split(' · ')[0]);
  let view=route.view;
  if(!Object.hasOwn(nav,view)&&!['login','onboard'].includes(view))view=legacy(p.model)||place;
  const manual=view==='feedback'&&place&&place!=='feedback';
  if(manual)view=place;
  const hit=findQuestion(p);
  state=getDefaultState();
  state.onboarded=!['login','onboard'].includes(view);
  guestEnteredSetup=view==='onboard';
  forceAuthGateScreen=view==='login';
  syncScreens();
  let target,notice=manual?'المكان الذي حدّده المرسل في نموذج الشكوى':route.view?'معاينة موضع الإبلاغ':'معاينة القسم المتاح في البلاغ القديم';
  const sections=['reading','grammar','listening','quick'];
  const pick=(selector,key,value)=>[...document.querySelectorAll(selector)].find(el=>el.dataset[key]===value);
  if(hit){
   const {m}=hit;const q=window.practiceQuestion(hit.q);
   const mock=route.mode==='mock_quiz';
   const section=[route.section,q.section,p.section,m.section].find(k=>sections.includes(k))||'grammar';
   const question={...q,examSection:section,examPart:[1,2,3].includes(route.part)?route.part:1};
   runnerSession={mode:mock?'mock_quiz':'hassani_quiz',section,sectionLabel:stepLayout.text('units',section)||section,
     title:m.title||'معاينة السؤال',questions:[question],currentIndex:0,answers:{},flaggedIds:[],playedAudioKeys:[String(q.passageId||q.pieceName||q.audio||q.id)],partElapsedSeconds:0};
   const quiz=ensureQuizRunnerView(mock);
   document.getElementById('mainApp').classList.add('hidden');
   quiz.classList.remove('hidden');document.body.classList.add('quiz-running');
   renderRunnerQuestion();
   target=document.getElementById('runnerQuestionStage');
   const counter=document.getElementById('runnerCounterText');
   if(counter)counter.textContent=/^\d+$/.test(p.number)?'السؤال '+p.number+' وقت الإبلاغ':'السؤال المبلّغ عنه';
   notice=p.prompt&&Array.from(q.prompt).slice(0,1500).join('')!==p.prompt?'تغيّر نص السؤال منذ إرسال البلاغ. هذه النسخة الحالية.':'السؤال المبلّغ عنه · معاينة دون إجابات الطالب';
  }else if(!view){
   document.body.replaceChildren();
   const note=document.createElement('p');note.style.padding='32px';
   note.textContent=p.prompt||'لم يُحفظ موضع محدّد لهذا البلاغ.';
   document.body.append(note);
   return status('تعذّر تحديد المكان بدقة')
  }else if(state.onboarded){
   if(view==='plan'&&route.training)view='training';   // a report from when the practice stood among the lessons
   if(view==='training'&&Object.hasOwn(TRAINING_TABS,route.section))activeTrainingTab=route.section;
   if(view==='plan'&&sections.includes(route.section)){
    activePlanSection=state.activePlanSection=route.section;
    state.activeUnitsView=route.lesson||route.all?'all':'plan';
    expandedLessonId=typeof route.lesson==='string'?route.lesson:null;
   }
   if(view==='mistakes'){
    if(MISTAKE_PARTS.includes(route.section))activeMistakeTab=route.section;
    if(sections.includes(route.subject))activeHassaniMistakeSection=route.subject
   }
   if(view==='plans'&&Number.isInteger(route.day)&&route.day>=1&&route.day<=90){
    state.customPlan.days=Math.max(state.customPlan.days||1,route.day);
    selectedCustomPlanDay=route.day
   }
   navigateTo(view);
   if(view==='hassani'){
    let group=route.frequent,section=route.section;
    if(route.model){
     const bank=window.HASSANI_MODELS_DATA;
     const source=Object.keys(bank).find(k=>bank[k].some(m=>m.id===route.model));
     if(source){group=source==='frequent';section=group?bank.frequent.find(m=>m.id===route.model).targetSection:source}
    }
    document.getElementById(group?'frequentMainSelectorCard':'fullModelsSelectorCard')?.click();
    const tab=group?pick('[data-freq-sub]','freqSub',section):pick('[data-full-sec]','fullSec',section);
    tab?.click();
    const button=pick('[data-hassani-trigger]','hassaniTrigger',route.model);
    if(button?.getAttribute('aria-expanded')==='false')button.click();
    target=button||tab;
    if(route.model&&!button)notice='النموذج غير متاح الآن، فُتح قسمه'
   }else if(view==='plan'){
    if(route.lesson)target=pick('[data-lesson-card]','lessonCard',route.lesson);
    if(route.lesson&&!target)notice='تعذّر العثور على العنصر، فُتح قسمه';
    target=target||document.querySelector('#planSectionList')
   }else if(view==='training'){
    if(route.category){
      target=pick('[data-training-category]','trainingCategory',route.category);
      if(target)target.open=true;
      else notice='تعذّر العثور على العنصر، فُتح قسمه'
    }
    target=target||document.querySelector('#trainingList')
   }else if(view==='faq'&&/^step-faq-\d+(-\d+)?$/.test(route.faq)){
    const group=route.faq.split('-').slice(0,3).join('-');
    for(const id of new Set([group,route.faq])){
     target=document.querySelector('.step-faq-trigger[aria-controls="'+id+'"]');target?.click()
    }
   }else if(view==='plans')target=pick('[data-plan-date]','planDate',String(route.day));
   if(p.question_id)notice='تعذّر مطابقة السؤال الحالي بدقة. فُتح القسم فقط.'
  }
  // Leave scrolling and text selection available without starting a new attempt or changing progress.
  if(!enabled)document.querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=true);
  if(!enabled)window.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation()},true);
  if(target){
   target.style.outline='2px solid var(--accent-text)';
   target.style.outlineOffset='-2px';
   setTimeout(()=>target.scrollIntoView({block:'start',behavior:'instant'}),320)
  }
  status(notice)
 }


 window.addEventListener('message',event=>{
   if(event.source!==parent || event.origin!==origin || !event.data)return;
   if(event.data.type==='report-preview'){
    enabled=event.data.editing===true;
    initialized=true;
    if(enabled)stepLayout.apply(event.data.layout);
    try{showReportedPlace(event.data.payload)}catch(err){
     console.error(err);
     parent.postMessage({type:'report-shown',status:'تعذّر عرض هذا الموضع في النسخة الحالية.'},origin)
    }
    return
   }
   if(event.data.type==='list-text'&&enabled){
    const list=new Map(),walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    while(walk.nextNode()){
     const node=walk.currentNode,el=node.parentElement;
     if(!node.data.trim()||!(el?.closest('select')||el)?.getClientRects().length)continue;
     const info=stepLayout.phrase(node);
     if(!info)continue;
     list.set(info.key,{key:info.key,label:info.label})
    }
    for(const el of document.querySelectorAll('[placeholder],[title],[aria-label],[alt]')){
     if(!el.getClientRects().length)continue;
     for(const attr of stepLayout.attrs){
      const item=stepLayout.attribute(el,attr);
      if(item)list.set(item.key,{key:item.key,label:item.label,attr})
     }
    }
    parent.postMessage({type:'page-text',items:[...list.values()]},origin);
    return
   }
   if(event.data.type==='pick-mode'){picking=!!event.data.active;clear();return}
   if(event.data.type!=='step-layout')return;
   enabled=!!event.data.editing;

   const {layout,view}=event.data;
   if(!initialized){
     state=getDefaultState();
     state.profile.name='سارة';
     initialized=true;
   }
   stepLayout.apply(layout);
   if(view){
     if(runnerSession)exitRunnerToPlatform(false);
     document.querySelectorAll('dialog[open]').forEach(d=>d.close());
     state.onboarded=!['login','onboard'].includes(view);
     guestEnteredSetup=view==='onboard';
     forceAuthGateScreen=view==='login';
     syncScreens();
     if(!state.onboarded){
       document.querySelectorAll('#onboardingScreen input[type=email],#onboardingScreen input[type=password]').forEach(n=>n.disabled=true);
       return;
     }
     navigateTo(view==='quiz'?'hassani':view==='result'?'mocks':view);
     if(view==='result'){
       // Preview only. Never save a simulated result to the student's history.
       const questions=generateBalancedMockQuestions(50);
       const answers={};
       questions.forEach((q,i)=>{if(i<45)answers[q.id]=i<32?q.correctIndex:(q.correctIndex+1)%4});
       showMockResult({kind:'small',correct:32,total:50,answered:45,elapsedSeconds:2870,
        sections:[{key:'listening',total:10,correct:10,answered:10},{key:'reading',total:20,correct:20,answered:20},{key:'grammar',total:20,correct:2,answered:15}],
        review:snapshotMockAnswers(questions,answers)});
     }
     if(view==='hassani')document.getElementById('fullModelsSelectorCard')?.click();
     if(view==='quiz'){
       const m=window.HASSANI_MODELS_DATA.grammar.find(m=>m.questions?.length);
       if(m)startRunner({mode:'hassani_quiz',section:'grammar',sectionLabel:'القرامر',modelId:m.id,title:'كويز: '+m.title,questions:m.questions});
     }
   }else if(event.data.actionOnly){return}
   else if(runnerSession){
     if(runnerSession.mode!=='mock_quiz'){
       renderRunnerQuestion();
       updateRunnerElapsedUi();
     }
   }else if(state.onboarded)renderAll();
   stepLayout.apply(layout);
 });
})();
