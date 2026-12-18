const STEP_TELEGRAM_ICON='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M21.4 3.7 2.9 10.8c-1.3.5-1.3 1.2-.2 1.5l4.8 1.5 1.8 5.5c.2.7.1 1 .8 1 .5 0 .7-.2 1-.5l2.4-2.3 4.9 3.6c.9.5 1.5.3 1.7-.9L23 5c.3-1.5-.6-2.2-1.6-1.3ZM8.2 13.5l10.9-6.9c.5-.3 1-.1.6.3l-9 8.1-.3 3.2-2.2-4.7Z"/></svg>';
function stepSupport(){
 const piece=key=>`<span data-support-text="${key}">${escapeHtml(stepLayout.text('copy',key))}</span>`;
 return `<div class="step-support" dir="rtl">${piece('supportStart')} ${stepReportButton()} ${piece('supportOr')} <a class="step-telegram" href="https://t.me/iihatem49" target="_blank" rel="noopener noreferrer" aria-label="حساب التواصل على تلجرام">${STEP_TELEGRAM_ICON}<span dir="ltr">@iihatem49</span></a></div>`;
}
function questionReportContext(q,index,session={}){
 const clip=(v,n)=>Array.from(String(v??'')).slice(0,n).join('');
 return q?{kind:'question',question_id:clip(q.originalQuestionId||q.id,180),model_id:clip(q.modelId||session.modelId||session.lessonId,120),model:clip(q.modelTitle||q.source||session.title,240),section:clip(q.section||q.examSection||session.section,80),page:clip(q.page,16),number:String(index+1),prompt:clip(q.prompt,1500)}:{kind:'site'};
}
function stepReportButton(q,index,session={}){
 const context=questionReportContext(q,index,session);
 return `<button type="button" dir="rtl" class="step-report" data-report="${escapeHtml(JSON.stringify(context))}"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 22V3Q9 1 13 3T21 3V14Q17 16 13 14T5 14"/></svg>${escapeHtml(stepLayout.text('copy',q?'reportQuestion':'reportSite'))}</button>`;
}
(() => {
 let receipts=[];
 window.resetReportReceipts=()=>{receipts=[]};
 const local=()=>['127.0.0.1:8853','127.0.0.1:8863'].includes(location.host);
 const saved=()=>receipts;
 const remember=(id,receipt)=>{receipts=[{id,receipt},...receipts.filter(r=>r.id!==id)].slice(0,100)};
 const receipt=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
 async function send(payload){
   if(window.stepPreview)throw Error('هذه معاينة فقط. لم يُرسل البلاغ.');
   const token=receipt();payload.receipt=token;let id;
   if(local()){
     const submit=body=>fetch('/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
     let res=await submit(payload),data=await res.json();
     if(res.status===400&&data.error==='تحقق من المدخلات'&&payload.origin){
       const {origin,...legacy}=payload;
       res=await submit(legacy);data=await res.json()
     }
     if(!res.ok||!data.id)throw Error(data.error||'تعذر حفظ البلاغ محليًا.');id=data.id;
   }else{
     if(location.protocol!=='https:'||!window.sbClient)throw Error('الإرسال غير متاح هنا. افتح المنصة من رابطها الرسمي.');
     let {data,error}=await window.sbClient.rpc('step_report',{payload});
     // Older RPCs reject extra fields before inserting. Never retry a network failure.
     if(error?.message==='Invalid report'&&payload.origin){
       const {origin,...legacy}=payload;
       ({data,error}=await window.sbClient.rpc('step_report',{payload:legacy}));
     }
     if(error||!data)throw Error(error?.message==='Rate limit'?'انتظر دقيقة ثم حاول مجددًا.':'تعذّر الإرسال. تحقق من الاتصال أو تفعيل قاعدة البلاغات.');id=data;
   }
   const session=local()?null:(await window.sbClient.auth.getSession().catch(()=>({data:{session:null}}))).data.session;
   if(local()||!session?.user?.id)remember(id,token);
   window.renderStepFeedback?.();
 }
 async function mine(){
   if(local()){
     const res=await fetch('/my-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({receipts:saved()})});
     if(!res.ok)throw Error('تعذر تحميل السجل');return res.json();
   }
   if(location.protocol==='https:'&&window.sbClient){
     const session=(await window.sbClient.auth.getSession()).data.session;
     const {data,error}=await window.sbClient.rpc('step_my_reports',{receipts:session?.user?.id?[]:saved()});
     if(error)throw Error('تعذر تحميل السجل. قد تحتاج تفعيل ترقية البلاغات.');return data||[];
   }
   return [];
 }
 async function deleteMyReport(button){
   if(document.querySelector('.report-remove[open]'))return;
   const dialog=document.createElement('dialog');
   dialog.className='report-box report-remove';
   dialog.dir='rtl';
   dialog.setAttribute('aria-labelledby','removeHeading');
   dialog.setAttribute('aria-describedby','removeDetail');
   dialog.innerHTML=`<form method="dialog"><h2 id="removeHeading">حذف البلاغ؟</h2>
    <p id="removeDetail">${escapeHtml(stepLayout.text('copy','deleteReportConfirm'))}</p>
    <div><button class="subtle-box" value="cancel" autofocus>إلغاء</button>
    <button value="remove" class="remove-confirm">حذف نهائي</button></div></form>`;
   document.body.append(dialog);
   dialog.onkeydown=e=>e.stopPropagation();
   const confirmed=await new Promise(resolve=>{
    dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='remove')};
    dialog.showModal()
   });
   if(!confirmed||!button.isConnected)return;
   button.disabled=true;
   const id=button.dataset.deleteReport;
   const receipt=saved().find(row=>row.id===id)?.receipt || null;
   try{
     if(local()){
       const result=await fetch('/delete-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,receipt})});
       if(!result.ok || (await result.json()).id!==id)throw Error();
     }else{
       const {data,error}=await window.sbClient.rpc('step_delete_report',{rid:id,receipt});
       if(error || !data)throw Error();
     }
     receipts=receipts.filter(row=>row.id!==id);
     await window.renderStepFeedback();
     showToast('تم حذف البلاغ.');
   }catch{
     button.disabled=false;
     showToast('تعذّر حذف البلاغ. حدّث الصفحة وتحقق من الاتصال.');
   }
 }
 window.renderStepFeedback=async()=>{
   const host=document.getElementById('view-feedback');if(!host)return;
   host.innerHTML=`<div class="surface-card rounded-2xl p-6 sm:p-8"><div class="flex items-center gap-3">${getNavIconHtmlForKey('feedback')}<h1 class="text-2xl font-extrabold">شكوى أو اقتراح</h1></div><p class="mt-3 text-sm" style="color:var(--text-secondary)">أرسل ما واجهته وحدد مكانه، وتابع حالته هنا. ${local()||!currentUser?'سجل هذه الجلسة مؤقت وينتهي عند تحديث الصفحة.':''}</p><div class="step-feedback-actions"><button type="button" class="accent-btn" data-report='{"kind":"site"}'>إرسال شكوى</button><button type="button" class="subtle-box" data-report='{"kind":"suggestion"}'>إرسال اقتراح</button></div></div><div class="surface-card rounded-2xl p-6"><h2 class="text-xl font-bold mb-3">شكاواي واقتراحاتي</h2><div id="step-my-reports" role="status">جارٍ تحميل السجل…</div></div>`;
   try{
     const rows=await mine();const target=host.querySelector('#step-my-reports');if(!target)return;
     target.innerHTML=rows.length?rows.map(r=>`<article class="step-my-report"><div class="flex justify-between gap-3"><strong>${r.payload?.kind==='suggestion'?'اقتراح':r.payload?.kind==='question'?'بلاغ عن سؤال':'شكوى'}</strong><span class="${r.resolved?'step-done':'step-open'}">${r.resolved?'تمت المعالجة':'قيد المراجعة'}</span></div><p>${escapeHtml(r.payload?.reason||'')}</p><small>${escapeHtml(r.payload?.location||r.payload?.model||'')} · ${new Date(r.created_at).toLocaleDateString('ar-SA-u-ca-gregory')}</small>${r.payload?.note?`<p dir="auto">${escapeHtml(r.payload.note)}</p>`:''}<button type="button" class="subtle-box rounded-xl px-3 py-2 text-xs font-bold" data-delete-report="${escapeHtml(r.id)}">حذف</button></article>`).join(''):'<p>ما أرسلت شكوى أو اقتراحًا بعد.</p>';
   }catch(error){const target=host.querySelector('#step-my-reports');if(target)target.textContent=error.message}
 };
 document.addEventListener('DOMContentLoaded',()=>{document.querySelector('#onboardingScreen > div')?.insertAdjacentHTML('beforeend',stepSupport())});
 document.addEventListener('click',e=>{
   const deleteButton=e.target.closest('[data-delete-report]');
   if(deleteButton)return deleteMyReport(deleteButton);
   const trigger=e.target.closest('[data-report]');if(!trigger)return;
   if (location.protocol === 'file:') {
     const guide = document.createElement('dialog');
     guide.className = 'report-box';
     guide.innerHTML = '<form method="dialog"><h2>إرسال البلاغات محليًا</h2><p>شغّل STEP-Developer.cmd من مجلد المشروع، ثم افتح موقع الطالب لإرسال الشكاوى والاقتراحات ومتابعتها.</p><div><a class="accent-btn rounded-xl p-3" href="http://127.0.0.1:8853/" target="_blank" rel="noopener">فتح موقع الطالب</a><button class="subtle-box">إغلاق</button></div></form>';
     document.body.append(guide);
     guide.onclose = () => guide.remove();
     guide.showModal();
     return;
   }
   const ctx=JSON.parse(trigger.dataset.report),question=ctx.kind==='question',suggestion=ctx.kind==='suggestion';
   // Snapshot the route at click time. No URL, user input, saved answers or account data.
   const inRunner=!!trigger.closest('#quizRunnerView') && runnerSession;
   const view=trigger.closest('#onboardingScreen')?(guestEnteredSetup?'onboard':'login'):activeNav;
   const route={view};
   if(inRunner){
     const idx=runnerSession.mockReviewQueue?.[runnerSession.mockReviewCursor||0]??runnerSession.currentIndex;
     const q=runnerSession.questions[idx];
     if(!question&&q)Object.assign(ctx,questionReportContext(q,idx,runnerSession),{kind:'site'});
     route.mode=runnerSession.mode;
     route.part=q?.examPart;
     route.section=q?.examSection||runnerSession.section;
   }else if(view==='plan'){
     route.section=activePlanSection;
     route.training=activePlanSection==='reading'?activeReadingTraining:activePlanSection==='grammar'?activeGrammarTraining:activePlanSection==='listening'&&activeListeningUnitsTab==='training';
     route.all=state.activeUnitsView==='all';
     if(!route.training)route.lesson=document.querySelector('[data-lesson-trigger][aria-expanded="true"]')?.closest('[data-lesson-card]')?.dataset.lessonCard;
     if(route.training&&activePlanSection==='listening')route.category=document.querySelector('[data-training-category][open]')?.dataset.trainingCategory;
   }else if(view==='hassani'){
     const tab=document.querySelector('[data-freq-sub].accent-btn,[data-full-sec].accent-btn');
     route.frequent=!!tab?.dataset.freqSub;
     route.section=tab?.dataset.freqSub||tab?.dataset.fullSec;
     route.model=document.querySelector('[data-hassani-trigger][aria-expanded="true"]')?.dataset.hassaniTrigger;
   }else if(view==='plans'){
     route.day=selectedCustomPlanDay;
   }else if(view==='mistakes'){
     route.section=activeMistakeTab;
     route.subject=activeHassaniMistakeSection;
   }else if(view==='faq'){
     const expanded=[...document.querySelectorAll('.step-faq-trigger[aria-expanded="true"]')].filter(b=>b.getClientRects().length&&!b.closest('[inert]'));
     route.faq=expanded.at(-1)?.getAttribute('aria-controls');
   }
   ctx.origin=JSON.stringify(route);
   if(ctx.origin.length>800)ctx.origin=JSON.stringify({view});
   if(!ctx.model)ctx.model=(stepLayout.text('nav',view)||'الدخول وإعداد الحساب').slice(0,240);
   const reasons=question?['الإجابة الصحيحة غير دقيقة','نص السؤال أو التسطير','خيار ناقص أو خاطئ','الصورة أو الرسم','القطعة أو التسجيل','سؤال مكرر','مشكلة أخرى']:suggestion?['تحسين تجربة الاستخدام','إضافة محتوى','تصميم الواجهة','اقتراح آخر']:['مشكلة في العرض','تسجيل الدخول','حفظ التقدم','الكويز أو المؤقت','رابط أو ملف لا يعمل','مشكلة أخرى'];
   const places=['الرئيسية','الخطة والدروس','نماذج الحساني','كويز النموذج أو القسم','الاختبار المحاكي','الأسئلة الشائعة','الملف الشخصي','الإعدادات','مكان آخر'];
   const dialog=document.createElement('dialog');dialog.className='report-box';dialog.dir='rtl';dialog.setAttribute('aria-labelledby','reportHeading');
   dialog.innerHTML=`<form><h2 id="reportHeading">${question?'الإبلاغ عن السؤال':suggestion?'إرسال اقتراح':'إرسال شكوى'}</h2>${question?`<p>السؤال ${ctx.number} · ${escapeHtml(ctx.model)}</p><blockquote dir="auto">${escapeHtml(ctx.prompt)}</blockquote>`:''}<label>المكان<select name="place" required>${question?`<option value="${escapeHtml(ctx.model)}">${escapeHtml(ctx.model)}</option>`:`<option value="">حدد مكان ${suggestion?'الاقتراح':'المشكلة'}</option>${places.map(p=>`<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}`}</select></label><label>تحديد أدق للمكان (اختياري) <input name="detail" maxlength="160" dir="auto" placeholder="مثلاً صفحة الدرس أو اسم النموذج"></label><label>${suggestion?'نوع الاقتراح':'سبب البلاغ'}<select name="reason" required><option value="">اختر السبب</option>${reasons.map(r=>`<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')}</select></label><label>${suggestion?'الاقتراح':'شرح المشكلة (اختياري)'} <textarea dir="auto" rows="4" name="note" maxlength="1000" ${suggestion?'required':''} placeholder="اكتب التفاصيل هنا"></textarea></label><p role="status">${window.stepPreview?'معاينة فقط · الإرسال معطّل':''}</p><div><button type="submit" class="accent-btn" ${window.stepPreview?'disabled':''}>إرسال</button><button type="button" class="subtle-box">إلغاء</button></div></form>`;
   document.body.append(dialog);const form=dialog.querySelector('form'),msg=form.querySelector('[role=status]'),cancel=form.querySelector('[type=button]'),submit=form.querySelector('[type=submit]');let busy=false;
   if(!question&&view!=='feedback'){
     const place={dashboard:1,plan:2,hassani:3,mocks:5,faq:6,profile:7,settings:8};
     form.elements.place.selectedIndex=inRunner?(route.mode==='mock_quiz'?5:4):(place[view]||9);
   }
   cancel.onclick=()=>dialog.close();dialog.oncancel=ev=>{if(busy)ev.preventDefault()};dialog.onclose=()=>dialog.remove();dialog.onkeydown=ev=>ev.stopPropagation();
   form.onsubmit=async ev=>{ev.preventDefault();if(busy||window.stepPreview)return;busy=submit.disabled=cancel.disabled=true;msg.textContent='جارٍ الإرسال…';
     try{await send({...ctx,reason:form.elements.reason.value,note:form.elements.note.value.trim(),location:[form.elements.place.value,form.elements.detail.value.trim()].filter(Boolean).join(' · ').slice(0,240)});msg.textContent='وصلنا ما أرسلته، ويمكنك متابعة حالته في قسم شكوى أو اقتراح.';submit.remove();form.querySelectorAll('label').forEach(n=>n.remove());cancel.textContent='رجوع'}
     catch(error){msg.textContent=error instanceof TypeError?'تعذّر الاتصال. حاول مجددًا.':error.message;submit.disabled=false}
     finally{busy=cancel.disabled=false;cancel.focus()}
   };dialog.showModal();
 });
})();
