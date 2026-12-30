/* English mode: every Arabic phrase that reaches the page is swapped for its English one.
   Loaded by i18n.js only. Nothing here changes questions' data, answers or saved progress. */
(() => {
  const ARABIC = /[\u0621-\u064A]/;
  const norm = text => text.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  const dictionary = new Map();
  for (const [key, value] of Object.entries({ ...window.STEP_EN_CONTENT, ...window.STEP_EN_UI })) dictionary.set(norm(key), value);

  // Phrases with {0}, {1}: numbers and names the site puts inside a sentence.
  const patterns = [];
  for (const [key, value] of dictionary) {
    if (!/\{\d+\}/.test(key)) continue;
    const fixed = key.replace(/\{\d+\}/g, '');
    // One letter is too little to match on, apart from "ص 135" (page).
    if ((fixed.match(/[\u0621-\u064A]/g) || []).length < 2 && fixed.trim() !== 'ص') continue;
    const order = [];
    const source = key.split(/(\{\d+\})/).map(part => {
      const slot = /^\{(\d+)\}$/.exec(part);
      if (!slot) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      order.push(slot[1]);
      return '([\\s\\S]*?)';
    }).join('');
    patterns.push({ test: new RegExp('^' + source + '$'), order, value, weight: fixed.length, name: key.startsWith('مرحب') || key.includes('يا {') });
  }
  patterns.sort((a, b) => b.weight - a.weight);

  const marks = text => text.replace(/؟/g, '?').replace(/،/g, ',').replace(/؛/g, ';');
  const cache = new Map();

  function find(text, depth) {
    if (!ARABIC.test(text)) return marks(text);
    if (dictionary.has(text)) return dictionary.get(text);
    if (depth > 4) return null;
    if (cache.has(text)) return cache.get(text);
    cache.set(text, null);
    const result = byPattern(text, depth) ?? byPieces(text, depth) ?? byEdges(text, depth);
    cache.set(text, result);
    return result;
  }

  function byPattern(text, depth) {
    for (const pattern of patterns) {
      const match = pattern.test.exec(text);
      if (!match) continue;
      const slots = {};
      let whole = true;
      pattern.order.forEach((slot, index) => {
        const raw = match[index + 1], part = find(raw.trim(), depth + 1);
        if (part === null && !pattern.name) whole = false;
        slots[slot] = part === null ? raw : raw.replace(raw.trim(), () => part);
      });
      if (whole) return pattern.value.replace(/\{(\d+)\}/g, (all, slot) => slots[slot] ?? '');
    }
    return null;
  }

  // "a · b", "a — b", "title: detail" and two sentences in one line are translated piece by piece.
  function byPieces(text, depth) {
    for (const separator of [/(\s*[·•|]\s*)/, /(\s+[—–]\s+)/, /(\n+)/, /(?<=[.!؟?])(\s+)/, /(\s*:\s+)/, /(\s+-\s+)/, /(\s*[،,]\s+)/, /(\s+\/\s+)/, /(\s+و(?=\d))/]) {
      const parts = text.split(separator);
      if (parts.length < 3) continue;
      const out = [];
      let whole = true;
      for (let i = 0; i < parts.length; i += 2) {
        const part = find(parts[i].trim(), depth + 1);
        if (part === null) { whole = false; break; }
        // "Grammar · القرامر" would read "Grammar · Grammar".
        const last = i ? out[out.length - 1].toLowerCase() : '';
        if (i && last === part.toLowerCase()) continue;
        if (i && part.toLowerCase().startsWith(last + ' ')) { out[out.length - 1] = part; continue; }
        if (i) out.push(parts[i - 1].trim() === 'و' ? ' and ' : marks(parts[i - 1]));
        out.push(part);
      }
      if (whole) return out.join('');
      // Titles written in both languages ("النحل · Bees"): the English half says it.
      if (/[·•|]/.test(parts[1])) {
        const pieces = parts.filter((_, i) => i % 2 === 0).map(piece => piece.trim());
        if (pieces.some(piece => !ARABIC.test(piece) && /[A-Za-z]{2}/.test(piece)))
          return pieces.map(piece => find(piece, depth + 1)).filter(piece => piece !== null).join(' · ');
      }
    }
    return null;
  }

  // Numbers, arrows, emoji and punctuation around a known phrase.
  function byEdges(text, depth) {
    const match = /^([^\p{L}]*)([\s\S]*?)([^\p{L}]*)$/u.exec(text);
    if (!match || !(match[1] || match[3])) return null;
    const inner = find(match[2], depth + 1);
    return inner === null ? null : marks(match[1]) + inner + marks(match[3]);
  }

  const missing = new Set();
  function translate(text) {
    if (typeof text !== 'string' || !ARABIC.test(text)) return text;
    const result = find(norm(text), 0);
    if (result === null) { missing.add(norm(text)); return text; }
    return text.match(/^\s*/)[0] + result + text.match(/\s*$/)[0];
  }
  window.stepI18n = { t: translate, missing };

  const ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt', 'data-label', 'label'];
  // The PDF reader's text layer is the document itself; students' typing is theirs.
  const SKIP = 'script,style,textarea,[contenteditable],.textLayer,[data-as-is]';

  function textNode(node) {
    const raw = node.data, parent = node.parentElement;
    if (!parent || parent.closest(SKIP)) return;
    if (!ARABIC.test(raw)) {
      // Dates saved by the Arabic page use Arabic digits and direction marks.
      if (/[\u0660-\u0669]/.test(raw)) node.data = raw.replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[\u200e\u200f]/g, '').replace(/\s*هـ/, ' AH');
      return;
    }
    const shown = translate(raw);
    if (shown === raw) { if (!parent.hasAttribute('dir')) parent.setAttribute('dir', 'auto'); return; }
    // An option with no value answers with its text: keep the Arabic one as its value.
    if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.value = parent.value;
    node.data = shown;
  }
  function element(el) {
    if (el.getAttribute('dir') === 'rtl' && !el.closest('.textLayer')) {
      el.setAttribute('dir', 'ltr');
      if (el.style.textAlign === 'right') el.style.textAlign = '';
    }
    for (const name of ATTRIBUTES) {
      const value = el.getAttribute(name);
      if (!value || !ARABIC.test(value)) continue;
      const shown = translate(value);
      if (shown !== value) el.setAttribute(name, shown);
    }
  }
  function scan(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    element(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) walker.currentNode.nodeType === 3 ? textNode(walker.currentNode) : element(walker.currentNode);
  }

  for (const name of ['alert', 'confirm', 'prompt']) {
    const native = window[name].bind(window);
    window[name] = (message, ...rest) => native(translate(message), ...rest);
  }

  const style = document.createElement('style');
  style.textContent = `
    html[lang=en] .text-right{text-align:left}
    html[lang=en] .reader-sheet.is-bad::after{content:"This page could not be displayed"}
    html[lang=en] .quiz-reference-figure--missing::after{content:"The question image could not be loaded. Replace the whole assets folder with the one from the new package."}
    html[lang=en] #sidebar{left:0!important;right:auto!important}
    @media (max-width:1023px){html[lang=en] #sidebar.translate-x-full{transform:translateX(-100%)!important}}
    @media (min-width:1024px){
      html[lang=en] #mainApp #sidebar{left:14px!important;right:auto!important}
      html[lang=en] #mainApp>main{margin-right:0!important;margin-left:17rem!important}
    }
    html[lang=en] #sidebar .border-b .text-xs{font-size:.69rem;letter-spacing:-.01em}
    html[lang=en] .reading-practice article h3,html[lang=en] #authEmailInput::placeholder,html[lang=en] #authPasswordInput::placeholder{text-align:left}`;
  document.head.append(style);

  scan(document.documentElement);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') textNode(record.target);
      else if (record.type === 'attributes') element(record.target);
      else for (const node of record.addedNodes) scan(node);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributeFilter: [...ATTRIBUTES, 'dir'] });
})();
