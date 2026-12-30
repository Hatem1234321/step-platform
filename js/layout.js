(() => {
 const defaults=window.STEP_LAYOUT_DEFAULTS;
 let cfg={};
 const text=(g,k)=>cfg.text?.[g]?.[k]||defaults[g][k];
 function order(g){
  const keys=Object.keys(defaults[g]);
  const kept=[...new Set(cfg.order?.[g]||[])].filter(k=>keys.includes(k));
  // A part that is newer than the saved order stands after the one it follows by default.
  keys.forEach((k,i)=>{if(!kept.includes(k))kept.splice(i?kept.indexOf(keys[i-1])+1:0,0,k)});
  return kept
 }
 const $=s=>document.querySelector(s);
 function label(el,value){if(el&&el.textContent!==value)el.textContent=value}
 function arrange(group,elements){
  if(window.stepPreview)for(const [key,node] of Object.entries(elements)){
   if(node)node.dataset.layoutPart=group+'.'+key
  }
  const nodes=order(group).map(k=>elements[k]);
  if(nodes.some(n=>!n||n.parentElement!==nodes[0].parentElement))return;
  const host=nodes[0].parentElement;
  if(nodes.every((n,i)=>host.children[i]===n))return;
  const anchor=document.createComment(group);
  host.insertBefore(anchor,[...host.children].find(n=>nodes.includes(n)));
  anchor.replaceWith(...nodes)
 }
 function labels(group,map){
  for(const [key,n] of Object.entries(map))label(n,text(group,key));
  arrange(group,map)
 }
 function hassani(){
  const full=$('#fullModelsSelectorCard'), frequent=$('#frequentMainSelectorCard');
  if(!full||!frequent)return;
  arrange('models',{full,frequent});
  label(full.querySelector('h3'),text('models','full'));label(frequent.querySelector('h3'),text('models','frequent'));
  const tabs={};
  for(const k of order('subjects')){
   tabs[k]=$('[data-full-sec="'+k+'"]');
   label(tabs[k],text('subjects',k)+' ('+(window.HASSANI_MODELS_DATA?.[k]?.length??0)+')')
  }
  arrange('subjects',tabs);
  label($('#view-hassani h2'),text('copy','bank'));
  label($('#hassaniStartSectionQuizBtn span:last-child'),text('copy','sectionQuiz'))
 }
 // Store originals per node/attribute, never read a student's input value.
 const originals=new WeakMap(), attributes=new WeakMap();
 const attrs=['placeholder','title','aria-label','alt'];
 let watching=false;
 function field(el,raw,attr=''){
  if(!el||!raw?.trim()||el.closest('script,style,svg,[contenteditable],.review-list article h3,.review-option>span,.review-list details p,.step-my-report p,.step-my-report small,.report-box blockquote,#sidebarUserName,[data-topbar-user-name],#activePlanSubtitle,#greetingTitle,[role=timer],[data-count],#profileName,#profileEmail'))return;
  if(!attr && (el.closest('textarea,[data-step-action],[data-support-text],.step-report,[data-nav],#runnerPieceTitle')))return;
  if(!attr&&el.closest('#runnerQuestionStage')&&!el.closest('summary,button:not([aria-pressed],.quiz-option)'))return;
  if(!attr&&el.closest('[data-hassani-card],[data-lesson-card]')&&el.closest('h2,h3,h4'))return;
  if(el.id && /userName|emailDisplay|avatar|timer|profileName/i.test(el.id))return;
  const scope=el.closest('section[id^=view-],#sidebar,#onboardingScreen,#quizRunnerView,#hatemBottomFooter,#mainApp,dialog,[role=dialog]');
  const literal=raw.trim();
  if(!/\p{L}/u.test(literal)||literal.length>12000||/\S+@\S+\.\S+/.test(literal))return;
  const area=scope?.id||scope?.classList[0]||'global';
  const legacy=area+'|'+literal;
  const values=[];
  // Tokens keep live totals and counters intact while their wording changes.
  const dynamic=!attr&&!cfg.phrases?.[legacy]&&!el.closest('h1,h2,h3,h4,a,.step-faq-category')&&
   !!el.closest('#runnerCounterText,#mockAnswerSummary,#runnerSectionBadge,.exam-breakdown,.exam-overview-copy,.review-list,#view-mocks,#view-dashboard,[data-hassani-card],[data-lesson-card]');
  const label=dynamic?literal.replace(/[0-9٠-٩]+(?:[:./][0-9٠-٩]+)*/g,n=>'{'+values.push(n)+'}'):literal;
  const key=area+'|'+(attr?'@'+attr+':':'')+label;
  return {key,label,literal,raw,values,attr}
 }
 function phrase(node){
  if(node?.nodeType!==3)return;
  const old=originals.get(node);
  return field(node.parentElement,old&&old.shown===node.data?old.raw:node.data)
 }
 function attribute(el,attr){
  const value=el.getAttribute(attr),old=attributes.get(el)?.[attr];
  return field(el,old&&old.shown===value?old.raw:value,attr)
 }
 function output(item){
  const replacement=cfg.phrases?.[item.key]||cfg.phrases?.['*|'+item.literal];
  if(!replacement)return item.raw;
  const rendered=item.values.length?replacement.replace(/\{(\d+)\}/g,(m,i)=>item.values[i-1]??m):replacement;
  return item.raw.replace(item.literal,()=>rendered)
 }
 function replacePhrase(node){
  const item=phrase(node);
  if(!item)return;
  const shown=output(item);
  if(shown!==node.data){
   const el=node.parentElement;
   if(el.matches('option:not([value])'))el.value=el.value;
   originals.set(node,{raw:item.raw,shown});node.data=shown
  }
 }
 function replaceAttributes(el){
  for(const name of attrs){
   if(!el.hasAttribute(name))continue;
   const item=attribute(el,name);
   if(!item)continue;
   const shown=output(item);
   if(shown===el.getAttribute(name))continue;
   if(!attributes.has(el))attributes.set(el,{});
   attributes.get(el)[name]={raw:item.raw,shown};
   el.setAttribute(name,shown)
  }
 }
 function scan(root){
  if(root.nodeType===3)return replacePhrase(root);
  if(root.nodeType!==1)return;
  replaceAttributes(root);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  while(w.nextNode())w.currentNode.nodeType===3?replacePhrase(w.currentNode):replaceAttributes(w.currentNode)
 }
 const observer=new MutationObserver(entries=>{
  for(const e of entries){
   if(e.type==='characterData')replacePhrase(e.target);
   else if(e.type==='attributes')replaceAttributes(e.target);
   else for(const n of e.addedNodes)scan(n)
  }
 });
 function syncPhrases(){
  const active=!!Object.keys(cfg.phrases||{}).length;
  if(!active&&!watching)return;
  observer.disconnect();scan(document.body);watching=active;
  if(active)observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributeFilter:attrs})
 }

 function button(key){
  const span=document.createElement('span');
  span.dataset.stepAction=key;span.textContent=text('actions',key);
  return span.outerHTML
 }
 function apply(next){
  cfg=next||{};
  document.title=text('copy','browserTitle');
  for(const el of document.querySelectorAll('[data-step-action]'))label(el,text('actions',el.dataset.stepAction));
  const id=cfg.identity;
  if(['rise','paper','orbit'].includes(id))document.documentElement.dataset.identity=id;
  else delete document.documentElement.dataset.identity;
  for(const svg of document.querySelectorAll('svg:has(> path[d^="M16.5 6.5H10"])'))svg.parentElement.classList.add('step-emblem');
  for(const el of document.querySelectorAll('[data-support-text]'))label(el,text('copy',el.dataset.supportText));
  for(const b of document.querySelectorAll('.step-report')){
   const key=JSON.parse(b.dataset.report).kind==='site'?'reportSite':'reportQuestion';
   if(b.lastChild?.nodeType===3)b.lastChild.nodeValue=text('copy',key)
  }
  document.documentElement.dataset.density=cfg.density||'normal';
  const welcome=$('#greetingTitle')?.parentElement?.parentElement;
  const days=$('#daysRemainingNum')?.closest('.surface-card'),progress=$('#overallProgressText')?.closest('.surface-card');
  const stats=days?.parentElement,tasks=$('#todayTasksList')?.closest('.surface-card');
  arrange('home',{welcome,stats,tasks});
  if(welcome)welcome.classList.add('step-welcome');
  arrange('tiles',{days,progress});
  label(days?.firstElementChild,text('tiles','days'));label(progress?.querySelector('span'),text('tiles','progress'));
  label(tasks?.querySelector('h2'),text('home','tasks'));label(tasks?.querySelector('h2 + p'),text('copy','today'));
  const intro=$('#activePlanSubtitle')?.previousSibling;
  if(intro?.nodeType===3)intro.nodeValue=text('copy','intro')+' • ';
  labels('shortcuts',{learn:$('#dashboardQuickActionsRow [onclick*="plan"]'),errors:$('#dashboardQuickActionsRow [onclick*="mistakes"]')});
  const units={};for(const k of order('units'))units[k]=$('[data-section-tab="'+k+'"]');
  labels('units',units);
  for(const el of document.querySelectorAll('[data-platform-beta]')){
    if(el.previousSibling?.nodeType===3)el.previousSibling.nodeValue=text('copy','brand')+' ';
  }
  for(const [key,selector] of Object.entries({
   log:'#emailTabLogin',signup:'#emailTabSignup',guest:'#continueAsGuestBtn',onboard:'#profileSetupStep h2',
   planTitle:'#view-plan h1',myUnits:'[data-units-view="plan"]',allUnits:'[data-units-view="all"]',
   errorsTitle:'#view-mistakes h1',settingsTitle:'#view-settings h1',faqTitle:'#view-faq h1'
  }))label($(selector),text('copy',key));
  label($('[data-brand-login]'),text('copy','loginTitle'));
  if(cfg.text?.home?.stats && stats){
   let h=$('#stepStatsTitle');
   if(!h){h=document.createElement('h2');h.id='stepStatsTitle';h.className='md:col-span-3 font-bold';stats.prepend(h)}
   h.textContent=text('home','stats');stats.prepend(h)
  }else $('#stepStatsTitle')?.remove();
  hassani();syncPhrases()
 }
 window.stepLayout={apply,text,button,order,hassani,phrase,attribute,attrs,hidden:key=>cfg.order?.omit?.includes(key)}
})();
