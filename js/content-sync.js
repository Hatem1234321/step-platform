// Locally published models are also the fallback when the cloud is unavailable.
(() => {
  const original = { ...window.STEP_QUESTION_MODELS, reading:window.HASSANI_READING_QUIZZES };
  const units = Object.fromEntries(Object.entries(UNITS_BY_SECTION).map(([k,list])=>[k,list.slice()]));
  let current = -1, checking = false;
  function apply(patch) {
    if (!patch || !Number.isSafeInteger(patch.revision) || patch.revision <= current) return;
    const models = Object.values(patch.models);
    for (const [key,list] of Object.entries(original)) {
      const rows = list.map(row=>patch.models[row.id] || row).concat(models.filter(m=>!m.unit && m.section===key && !list.some(row=>row.id===m.id)));
      const visible = rows.filter(row=>!row.hidden);
      if (key==='reading') window.HASSANI_READING_QUIZZES=visible;
      else window.STEP_QUESTION_MODELS[key]=visible;
    }
    for (const [key,list] of Object.entries(units)) {
      UNITS_BY_SECTION[key]=list.map(row=>{
        const update=patch.models[row.id];
        return update?.unit ? {...row,...update} : row;
      }).concat(models.filter(m=>m.unit&&m.addedLesson&&m.section===key&&!list.some(row=>row.id===m.id)).sort((a,b)=>a.number-b.number));
    }
    current=patch.revision;
    const edits=patch.layout?.practice||{};
    window.practiceQuestion=q=>Object.hasOwn(edits,q.id)?{...q,...edits[q.id],promptUnderlines:undefined}:q;
    window.STEP_FAQ=Array.isArray(patch.faq)?patch.faq:[];
    window.stepLayout.apply(patch.layout);
    if(window.refreshStepModels) {
      window.refreshStepModels();
      if(typeof renderAll==='function') renderAll();
    }
  }
  apply(window.STEP_UPDATES);
  const local = location.host==='127.0.0.1:8853';
  async function check(){
    if(checking || document.hidden || document.body.classList.contains('quiz-running') || document.querySelector('[data-quiz-start],[data-quiz-resume]')) return;
    checking=true;
    try {
      let resp;
      if(local) resp=await fetch('/updates?since='+current,{cache:'no-store'});
      else if(window.STEP_UPDATES.cloud && location.protocol==='https:') {
        resp=await fetch(SUPABASE_URL+'/rest/v1/rpc/step_content',{method:'POST',headers:{apikey:SUPABASE_ANON_KEY,'Content-Type':'application/json'},body:JSON.stringify({since_revision:current})});
      }
      if(resp?.ok && resp.status!==204){
        const update=await resp.json();
        if(!document.body.classList.contains('quiz-running')) apply(update);
      }
    } catch(e){console.warn('تعذّر تحديث المحتوى، النسخة المحفوظة متاحة.',e.message)}
    finally{checking=false}
  }
  if(local || window.STEP_UPDATES.cloud) {
    window.addEventListener('load',check);
    window.addEventListener('focus',check);
    setInterval(check,local?3500:60000);
  }
})();
