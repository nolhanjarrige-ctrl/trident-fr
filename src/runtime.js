/* Traduction française de Trident Studio (interface seulement, ne touche pas au tranchage). */
(() => {
  const D = window.__TRIDENT_FR__;
  if (!D) return;
  const ui = new Map(Object.entries(D.ui));
  const labels = new Map(Object.entries(D.labels));
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pats = D.patterns.map(([en, fr]) => [new RegExp('^' + en.split('{}').map(esc).join('([\\s\\S]*?)') + '$'), fr]);
  const cache = new Map();
  const core = (s, depth) => {
    if (ui.has(s)) return ui.get(s);
    if (depth > 2 || s.length > 1200) return s;
    for (const [re, fr] of pats) {
      const m = re.exec(s);
      if (m) { let i = 0; return fr.replace(/\{\}/g, () => { const v = m[++i] ?? ''; return v ? core(v, depth + 1) : v; }); }
    }
    return s;
  };
  const t = (raw) => {
    if (!raw || !/[A-Za-z]{2}|[”’]|e\.g\./.test(raw)) return raw;
    if (cache.has(raw)) return cache.get(raw);
    const lead = /^\s*/.exec(raw)[0];
    const trail = lead.length === raw.length ? '' : /\s*$/.exec(raw)[0];
    const mid = raw.slice(lead.length, raw.length - trail.length).replace(/\s+/g, ' ');
    const fr = core(mid, 0);
    const out = fr === mid ? raw : lead + fr + trail;
    if (cache.size > 5000) cache.clear();
    cache.set(raw, out);
    return out;
  };

  /* 1. Noms, descriptions et choix des réglages : traduction officielle d'OrcaSlicer, à la source,
        pour que la recherche marche aussi en français. Les clés et valeurs envoyées au trancheur ne changent pas. */
  const lab = (s) => (s && labels.get(s)) || s;
  const realFetch = window.fetch;
  window.fetch = async function (input, init) {
    const res = await realFetch.call(this, input, init);
    try {
      const url = new URL(typeof input === 'string' ? input : input.url || String(input), location.href);
      if (!res.ok || url.origin !== location.origin || !url.pathname.endsWith('/settings/schema')) return res;
      const data = await res.clone().json();
      for (const d of data.settings) {
        d.label = lab(d.label);
        d.description = lab(d.description);
        if (d.enum_labels) d.enum_labels = d.enum_labels.map(lab);
      }
      return new Response(JSON.stringify(data), { status: res.status, headers: { 'Content-Type': 'application/json' } });
    } catch { return res; }
  };
  for (const name of ['alert', 'confirm']) {
    const real = window[name].bind(window);
    window[name] = (m) => real(t(String(m)));
  }

  /* 2. Textes affichés. */
  const SKIP = '.tfr,script,style,textarea,code,pre,[contenteditable]';
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt', 'label'];
  const done = new WeakMap();
  const text = (n) => {
    const v = n.nodeValue;
    if (done.get(n) === v) return;
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) return;
    const fr = v.trim() === 'Back' && p.tagName !== 'BUTTON' ? 'Arrière' : t(v);
    if (fr !== v) {
      if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.value);
      n.nodeValue = fr;
    }
    done.set(n, fr);
  };
  const attrs = (e) => {
    if (e.closest('.tfr')) return;
    for (const a of ATTRS) {
      const v = e.getAttribute(a);
      if (!v) continue;
      const fr = t(v);
      if (fr !== v) e.setAttribute(a, fr);
    }
  };
  const walk = (root) => {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    attrs(root);
    for (const e of root.querySelectorAll('[title],[placeholder],[aria-label],[alt],optgroup[label]')) attrs(e);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(text);
  };
  document.documentElement.lang = 'fr';
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') text(m.target);
      else attrs(m.target);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  window.__TRIDENT_FR_T__ = t;
})();
