/* Site language. Arabic is the page as written. English loads the dictionaries and the
   translator, which rewrites what is on screen and leaves the data and saved progress alone. */
(() => {
  let lang = 'ar';
  try { if (localStorage.getItem('stepLang') === 'en') lang = 'en'; } catch { /* storage blocked */ }
  window.stepLang = {
    now: lang,
    set(next) {
      if (next === lang) return;
      try { localStorage.setItem('stepLang', next); } catch { return; }
      location.reload();
    }
  };
  if (lang !== 'en') return;
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
  // Written in place so they run, in this order, before the site's own deferred scripts.
  for (const name of ['lang-en-ui', 'lang-en-content', 'i18n-en']) document.write(`<script defer src="js/${name}.js?v=en14"><\/script>`);
})();
