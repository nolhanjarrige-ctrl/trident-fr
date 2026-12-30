/* Réglages avancés façon OrcaSlicer : tous les réglages visibles, par onglets.
   Le panneau lit et écrit l'état de Trident lui-même (mêmes surcharges, mêmes profils enregistrés). */
(() => {
  const L = window.__TRIDENT_LAYOUT__;
  if (!L) return;
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in props || {}) k === 'class' ? (e.className = props[k]) : k in e ? (e[k] = props[k]) : e.setAttribute(k, props[k]); e.append(...kids.filter((x) => x != null)); return e; };
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const QUICK = { layer_height: 'layer_height', sparse_infill_density: 'sparse_infill_density', wall_loops: 'wall_loops', sparse_infill_pattern: 'sparse_infill_pattern', curr_bed_type: 'curr_bed_type', enable_support: 'enable_support', enable_prime_tower: 'enable_prime_tower', support_type: 'support_type', support_on_build_plate_only: 'support_buildplate_only', seam_position: 'seam_position', brim_type: 'brim_type' };
  const SHORT = { layer_height: 'hauteur de couche', sparse_infill_density: 'remplissage', wall_loops: 'parois', sparse_infill_pattern: 'motif de remplissage', enable_support: 'supports', enable_prime_tower: 'tour de purge', support_type: 'type de support', support_on_build_plate_only: 'supports sur plateau seulement', seam_position: 'couture', brim_type: 'bordure' };
  const MATERIAL_SECTION = new Set(['nozzle_diameter', 'nozzle_type']);
  const sla = new Set(L.sla);

  /* État React courant : l'objet « c » que Trident passe à son panneau de réglages. */
  const ctrl = () => {
    const root = document.getElementById('root');
    const key = root && Object.keys(root).find((k) => k.startsWith('__reactContainer$'));
    const top = key && root[key];
    const stack = top ? [top.stateNode?.current || top] : [];
    for (let n = 0; stack.length && n < 20000; n++) {
      const f = stack.pop();
      const c = f.memoizedProps && f.memoizedProps.c;
      if (c && Array.isArray(c.schema) && c.advancedOverrides && c.quickSettings && c.handleAdvancedOverridesChange && c.handleQuickSettingsChange) return c;
      if (f.sibling) stack.push(f.sibling);
      if (f.child) stack.push(f.child);
    }
    return null;
  };

  let c = null, defs = new Map(), tab = 'Qualité', query = '', simple = false, rows = [], box = null, sig = [], places = null;
  try { simple = localStorage.getItem('tfr-simple') === '1'; } catch {}

  /* Profils complets (valeurs héritées résolues par Trident) */
  let cache = new Map(), cacheFor = null, prof = { process: null, machine: null, filament: [] };
  const detail = (kind, name) => {
    if (!name) return Promise.resolve(null);
    const list = c.profiles.filter((p) => p.kind === kind && p.name === name);
    const p = list.find((x) => x.vendor === c.vendor) || list[0];
    if (!p) return Promise.resolve(null);
    const k = [p.vendor, kind, name].map(encodeURIComponent).join('/');
    if (!cache.has(k)) cache.set(k, fetch('/profiles/' + k, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => d && d.data).catch(() => { cache.delete(k); return null; }));
    return cache.get(k);
  };
  const loadProfiles = async () => {
    if (cacheFor !== c.profiles) { cache = new Map(); cacheFor = c.profiles; }
    const want = sig;
    const [process, machine, ...filament] = await Promise.all([detail('process', c.processName), detail('machine', c.printerName), ...c.filamentSlots.map((s) => detail('filament', s.profile))]);
    if (want !== sig) return;
    prof = { process, machine, filament };
    update();
  };

  const isVec = (d) => /s$/.test(d.type) && d.type !== 'points_groups' || d.type === 'points_groups';
  const flat = (v) => (Array.isArray(v) ? v.map(String).join(',') : v == null ? '' : String(v));
  const inherited = (key) => {
    const d = defs.get(key);
    if (prof.filament.some((f) => f && key in f)) {
      const v = prof.filament.map((f) => { const x = f && f[key]; return Array.isArray(x) ? (x[0] ?? '') : x ?? ''; }).map(String);
      return v.every((x) => x === 'nil' || x === '') ? '' : v.join(d && d.type === 'strings' ? ' | ' : ',');
    }
    for (const p of [prof.process, prof.machine]) if (p && key in p) return flat(p[key]);
    return flat(d && d.default);
  };
  const isQuick = (k) => k in QUICK;
  const value = (key) => {
    if (isQuick(key)) {
      const q = c.quickSettings[QUICK[key]];
      if (q === '' || q == null) return inherited(key);
      return key === 'sparse_infill_density' ? q + '%' : String(q);
    }
    return key in c.advancedOverrides ? String(c.advancedOverrides[key]) : inherited(key);
  };
  const same = (a, b) => { if (a === b) return true; const x = String(a).replace(/%$/, ''), y = String(b).replace(/%$/, ''); return /%$/.test(a) === /%$/.test(b) && x !== '' && y !== '' && Number(x) === Number(y); };
  const changed = (key) => (/^support_(type|on_build_plate_only)$/.test(key) && c.quickSettings.enable_support !== '1' ? false : isQuick(key) ? !!prof.process && key !== 'curr_bed_type' && !same(value(key), inherited(key)) : key in c.advancedOverrides);

  const quickPatch = (key, v) => ({ [QUICK[key]]: key === 'sparse_infill_density' ? String(parseFloat(v) || 0) : v });
  const write = (key, v) => {
    const now = ctrl();
    if (!now) return;
    c = now;
    if (isQuick(key)) return c.handleQuickSettingsChange({ ...c.quickSettings, ...quickPatch(key, v) });
    const next = { ...c.advancedOverrides };
    if (v === null || same(v, inherited(key))) delete next[key]; else next[key] = v;
    c.handleAdvancedOverridesChange(next);
  };
  const resetKeys = (keys) => {
    c = ctrl() || c;
    const next = { ...c.advancedOverrides };
    let q = { ...c.quickSettings };
    let quick = false, adv = false;
    for (const k of keys) {
      if (isQuick(k)) { quick = true; q = { ...q, ...(k === 'seam_position' || k === 'brim_type' ? { [QUICK[k]]: '' } : quickPatch(k, inherited(k))) }; }
      else if (k in next) { delete next[k]; adv = true; }
    }
    if (quick) c.handleQuickSettingsChange(q);
    if (adv) c.handleAdvancedOverridesChange(next);
    setTimeout(check, 30);
  };

  /* Pourquoi un réglage est en lecture seule ici (null = modifiable) */
  const locked = (key, d) => {
    if (MATERIAL_SECTION.has(key)) return 'À régler dans « Matériau », plus haut.';
    if (d.type === 'strings' || key.endsWith('_gcode') || key === 'post_process') return 'Lecture seule ici : à changer dans le profil (« Modifier »).';
    return null;
  };
  /* Nettoie une saisie ; undefined = saisie refusée */
  const NUM = /^-?\d*\.?\d+$/;
  const parse = (d, key, raw) => {
    let v = raw.trim();
    if (['int', 'ints', 'float', 'floats', 'percent', 'percents', 'float_or_percent', 'floats_or_percents'].includes(d.type)) {
      const many = isVec(d) && inherited(key).includes(',');
      if (!many) v = v.replace(',', '.');
      const base = d.type.replace(/s_or_percents$/, '_or_percent').replace(/s$/, '');
      const parts = v.split(',').map((x) => x.trim());
      for (let i = 0; i < parts.length; i++) {
        if (parts[i] === 'nil' && isVec(d)) continue;
        const pct = parts[i].endsWith('%');
        const n = pct ? parts[i].slice(0, -1).trim() : parts[i];
        if (!NUM.test(n) || (pct && base !== 'percent' && base !== 'float_or_percent') || (base === 'int' && !/^-?\d+$/.test(n))) return undefined;
        const m = L.meta[key] || {};
        if (!(pct && base === 'float_or_percent') && ((m.a != null && +n < m.a) || (m.b != null && +n > m.b))) return undefined;
        parts[i] = base === 'percent' ? n + '%' : pct ? n + '%' : n;
      }
      return parts.join(',');
    }
    return v;
  };
  /* Règles d'Orca : lignes cachées / grisées, et choix possibles selon les autres réglages */
  let rules = { hidden: new Set(), off: new Set() };
  const STYLES = { normal: ['default', 'grid', 'snug'], tree: ['default', 'tree_slim', 'tree_strong', 'tree_hybrid', 'organic'] };
  const applyRules = () => {
    try { rules = window.__TRIDENT_RULES__(value, c.vendor === 'BBL'); } catch (e) { console.error('Trident FR : règles', e); rules = { hidden: new Set(), off: new Set() }; }
  };
  const choices = (key, d) => {
    let list = d.enum_values;
    if (key === 'support_style') list = STYLES[value('support_type').startsWith('tree') ? 'tree' : 'normal'].filter((v) => list.includes(v));
    if (key === 'curr_bed_type' && Array.isArray(c.allowedBedTypes)) list = list.filter((v) => c.allowedBedTypes.includes(v));
    if (key === 'brim_type' && !/^(1|true)/.test(value('belt_printer'))) list = list.filter((v) => v !== 'leading_edge_only');
    return list;
  };
  /* Comme Orca : un style incompatible avec le type de support revient à « Défaut » */
  const fixStyle = () => {
    const d = defs.get('support_style');
    if (!prof.process || !d || !d.enum_values || c.quickSettings.enable_support !== '1') return;
    if (!choices('support_style', d).includes(value('support_style'))) { write('support_style', 'default'); setTimeout(check, 30); }
  };
  const limits = (key) => { const m = L.meta[key] || {}; return m.a != null && m.b != null ? `entre ${m.a} et ${m.b}` : m.a != null ? `${m.a} minimum` : m.b != null ? `${m.b} maximum` : 'un nombre'; };

  const row = (key, where) => {
    const d = defs.get(key);
    const lock = locked(key, d);
    const vec = isVec(d);
    let input, set;
    const count = () => Math.max(1, inherited(key).split(',').length);
    const spread = (v) => (vec ? Array(count()).fill(v).join(',') : v);
    const one = (v) => { const p = v.split(','); return vec && p.every((x) => x === p[0]) ? p[0] : v; };
    const apply = (v) => { write(key, v); setTimeout(check, 30); };
    if (lock) {
      const long = key.endsWith('_gcode') || d.type === 'strings';
      input = el(long ? 'textarea' : 'input', { readOnly: true, class: 'tfr-ro', title: lock });
      if (long) input.rows = 1;
      set = (v) => { const s = v.replace(/\\n/g, '\n'); input.value = s || '—'; if (long) input.rows = Math.min(8, Math.max(1, s.split('\n').length)); };
    } else if (d.type === 'bool' || (d.type === 'bools')) {
      input = el('input', { type: 'checkbox' });
      input.onchange = () => apply(spread(input.checked ? '1' : '0'));
      set = (v) => { const o = one(v); input.checked = o === '1' || o === 'true'; input.indeterminate = vec && v.includes('0') && v.includes('1'); };
    } else if (d.enum_values && d.enum_values.length && (d.type === 'enum' || d.type === 'enums' || d.type === 'string')) {
      input = el('select');
      let drawn = '';
      const fill = () => {
        const list = choices(key, d);
        if (drawn === list.join('|')) return;
        drawn = list.join('|');
        input.replaceChildren(...list.map((v) => { const lab = (d.enum_labels && d.enum_labels[d.enum_values.indexOf(v)]) || v; return el('option', { value: v }, lab === v ? window.__TRIDENT_FR_T__(v) : lab); }));
      };
      input.onchange = () => apply(spread(input.value));
      set = (v) => { fill(); const o = one(v); for (const x of [...input.options]) if (x.dataset.extra && x.value !== o) x.remove(); if (![...input.options].some((x) => x.value === o)) input.append(el('option', { value: o, 'data-extra': '1' }, o || '—')); input.value = o; };
    } else {
      input = el('input', { type: 'text', autocomplete: 'off', spellcheck: false });
      if (/int|float|percent/.test(d.type)) input.inputMode = vec ? 'text' : 'decimal';
      input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } };
      input.onchange = () => {
        const v = input.value.trim() === '' ? null : parse(d, key, input.value);
        if (v === undefined) { r.classList.add('tfr-bad'); err.textContent = `Valeur refusée : ${limits(key)}${/int/.test(d.type) ? ', sans décimale' : ''}.`; return; }
        if (v === null) resetKeys([key]); else apply(v);
      };
      set = (v) => { if (document.activeElement === input) return; if (r.classList.contains('tfr-bad')) { r.classList.remove('tfr-bad'); } err.textContent = ''; input.value = one(v); };
    }
    const label = d.label || key;
    input.setAttribute('aria-label', label);
    const raw = (L.meta[key] || {}).u || '';
    const unit = raw === '%' && /percent/.test(d.type) ? '' : raw.replace(/\blayers?\b/, 'couches').replace(/\bor\b/, 'ou');
    const undo = el('button', { type: 'button', class: 'tfr-undo', title: 'Revenir à la valeur du profil', 'aria-label': `Revenir à la valeur du profil : ${label}` }, '↺');
    undo.onclick = () => { r.classList.remove('tfr-bad'); err.textContent = ''; resetKeys([key]); };
    const help = el('div', { class: 'tfr-help', hidden: true });
    const err = el('div', { class: 'tfr-err' });
    const name = el('button', { type: 'button', class: 'tfr-name', 'aria-expanded': 'false' }, label);
    name.onclick = () => {
      help.hidden = !help.hidden; name.setAttribute('aria-expanded', String(!help.hidden));
      const base = inherited(key).replace(/\\n/g, '\n');
      help.replaceChildren(el('div', {}, d.description || 'Pas de description.'), lock ? el('div', { class: 'tfr-lock' }, lock) : '', el('small', {}, `Profil : ${base.length > 80 ? base.slice(0, 80) + '…' : base || '—'} · ${key}`));
    };
    const r = el('div', { class: 'tfr-row' + (lock ? ' tfr-wide' : '') }, name, el('div', { class: 'tfr-ctl' }, undo, input, el('span', { class: 'tfr-unit' }, unit || '')), err, help);
    if (where) name.append(el('small', {}, where));
    const paint = () => { const on = changed(key); const hid = rules.hidden.has(key), idle = hid || rules.off.has(key); r.hidden = hid && !where; r.classList.toggle('tfr-off', idle); if (!lock) input.disabled = idle; r.title = idle ? 'Sans effet avec les autres réglages actuels' : ''; r.classList.toggle('tfr-mod', on); undo.hidden = !on || !!lock; set(value(key)); };
    return { r, paint, key };
  };

  /* Onglets */
  const buildPlaces = () => {
    const out = new Map();
    const seen = new Set();
    const put = (t, g, k) => { const ks = k.filter((x) => defs.has(x) && !seen.has(x)); if (!ks.length) return; ks.forEach((x) => seen.add(x)); if (!out.has(t)) out.set(t, []); out.get(t).push({ g, ks }); };
    for (const g of L.process) put(g.p, g.t, g.k);
    for (const g of L.filament) put('Filament', g.t === 'Avancé' ? g.p + ' : ' + g.t : g.t, g.k);
    for (const g of L.machine) put('Imprimante', g.t === 'Avancé' ? g.p + ' : ' + g.t : g.t, g.k);
    put('Divers', 'Plateau et réglages internes', [...defs.keys()].filter((k) => !sla.has(k)));
    return out;
  };
  const NOTES = {
    Filament: 'Appliqué à ce tranchage seulement, pas au profil du filament. Avec plusieurs emplacements : une valeur par emplacement, séparées par des virgules.',
    Imprimante: "Appliqué à ce tranchage seulement, pas au profil de l'imprimante.",
    Divers: 'Réglages internes du trancheur, rarement utiles.',
  };
  let tabsEl, bodyEl, bannerEl, searchEl, modeEl;
  const visible = (k) => !simple || (L.meta[k] && L.meta[k].s) || changed(k);
  const modified = () => [...defs.keys()].filter((k) => changed(k));
  const drawTabs = () => {
    const mods = new Set(modified());
    const list = [...places.keys(), 'Modifiés'];
    tabsEl.replaceChildren(...list.map((t) => {
      const n = t === 'Modifiés' ? mods.size : places.get(t).reduce((s, g) => s + g.ks.filter((k) => mods.has(k)).length, 0);
      const b = el('button', { type: 'button', role: 'tab', 'aria-selected': String(t === tab && !query) }, t, n ? el('span', { class: 'tfr-n' }, String(n)) : null);
      b.onclick = () => { tab = t; query = ''; searchEl.value = ''; draw(); };
      return b;
    }));
  };
  const draw = () => {
    rows = [];
    const group = (title, keys, where) => {
      const rs = keys.map((k) => row(k, where && where(k)));
      rows.push(...rs);
      return el('details', { open: true, class: 'tfr-group' }, el('summary', {}, title), ...rs.map((x) => x.r));
    };
    const kids = [];
    const whereOf = (k) => { for (const [t, gs] of places) for (const g of gs) if (g.ks.includes(k)) return `${t} › ${g.g}`; return ''; };
    if (query) {
      const words = fold(query).split(/\s+/).filter(Boolean);
      const hits = [];
      for (const [t, gs] of places) for (const g of gs) for (const k of g.ks) {
        const d = defs.get(k), name = fold(`${d.label} ${k} ${t} ${g.g}`), all = name + ' ' + fold(d.description);
        if (words.every((w) => all.includes(w))) { const lab = fold(d.label), q = fold(query); hits.push([k === q || lab === q ? 0 : lab.startsWith(q) ? 1 : words.every((w) => lab.includes(w)) ? 2 : words.every((w) => name.includes(w)) ? 3 : 4, k]); }
      }
      hits.sort((a, b) => a[0] - b[0]);
      kids.push(hits.length ? group(`${hits.length} résultat${hits.length > 1 ? 's' : ''}${hits.length > 80 ? ' (80 premiers)' : ''}`, hits.slice(0, 80).map((h) => h[1]), whereOf) : el('p', { class: 'tfr-note' }, 'Aucun réglage trouvé.'));
    } else if (tab === 'Modifiés') {
      const keys = modified();
      if (keys.length) { const b = el('button', { type: 'button', class: 'tfr-all' }, 'Tout remettre comme le profil'); b.onclick = () => { resetKeys(keys); setTimeout(draw, 80); }; kids.push(b, group('Différents du profil', keys, whereOf)); }
      else kids.push(el('p', { class: 'tfr-note' }, 'Rien de modifié : le profil est utilisé tel quel.'));
    } else {
      if (NOTES[tab]) kids.push(el('p', { class: 'tfr-note' }, NOTES[tab]));
      for (const g of places.get(tab) || []) { const ks = g.ks.filter(visible); if (ks.length) kids.push(group(g.g, ks)); }
      if (kids.length === (NOTES[tab] ? 1 : 0)) kids.push(el('p', { class: 'tfr-note' }, 'Pas de réglage simple ici : passe sur « Tous ».'));
    }
    bodyEl.replaceChildren(...kids);
    update();
  };
  /* Les réglages de base de Trident ne suivent pas le profil choisi : on le montre au lieu de le laisser passer. */
  const show = (k, v) => { const d = defs.get(k); if (d.type === 'bool') return v === '1' ? 'oui' : 'non'; const i = (d.enum_values || []).indexOf(v); const lab = (i >= 0 && d.enum_labels && d.enum_labels[i]) || v; return (lab === v ? window.__TRIDENT_FR_T__(v) : lab) || '—'; };
  const banner = () => {
    const ks = Object.keys(QUICK).filter((k) => defs.has(k) && changed(k));
    bannerEl.hidden = !ks.length;
    if (!ks.length) return;
    const b = el('button', { type: 'button', class: 'tfr-all' }, 'Reprendre les valeurs du profil');
    b.onclick = () => resetKeys(ks);
    bannerEl.replaceChildren(el('div', {}, `Le bloc « Réglages » remplace le profil « ${c.processName} » : `, ks.map((k) => `${SHORT[k]} ${show(k, value(k))} (profil : ${show(k, inherited(k))})`).join(', ') + '.'), b);
  };
  const update = () => { if (!box || !box.isConnected) return; applyRules(); fixStyle(); rows.forEach((r) => r.paint()); for (const g of bodyEl.querySelectorAll('.tfr-group')) g.hidden = ![...g.querySelectorAll('.tfr-row')].some((x) => !x.hidden); drawTabs(); banner(); };

  const mount = (host) => {
    searchEl = el('input', { type: 'search', placeholder: 'Chercher un réglage : jupe, rétraction, couture…', 'aria-label': 'Chercher un réglage' });
    let timer; searchEl.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { query = searchEl.value.trim(); draw(); }, 200); };
    modeEl = el('button', { type: 'button', class: 'tfr-mode' });
    const modeText = () => { modeEl.textContent = simple ? 'Simple' : 'Tous'; modeEl.title = simple ? 'Seuls les réglages simples sont affichés' : 'Tous les réglages sont affichés'; };
    modeEl.onclick = () => { simple = !simple; try { localStorage.setItem('tfr-simple', simple ? '1' : '0'); } catch {} modeText(); draw(); };
    modeText();
    bannerEl = el('div', { class: 'tfr-banner', hidden: true });
    tabsEl = el('div', { class: 'tfr-tabs', role: 'tablist' });
    bodyEl = el('div', { class: 'tfr-body' });
    box = el('div', { class: 'tfr' }, bannerEl, el('div', { class: 'tfr-top' }, searchEl, modeEl), tabsEl, bodyEl);
    host.append(box);
    host.classList.add('tfr-on');
  };
  const check = () => {
    const host = document.querySelector('details.advanced-settings');
    if (!host || !host.open || document.hidden) return;
    const now = ctrl();
    if (!now || !now.schema.length) return;
    c = now;
    const fresh = !box || !box.isConnected || box.parentElement !== host;
    const next = [c.schema, c.profiles, c.vendor, c.printerName, c.processName, c.filamentSlots.map((s) => s.profile).join('|'), c.advancedOverrides, c.quickSettings];
    const diff = (i) => next[i] !== sig[i];
    const schemaChanged = diff(0), profChanged = [1, 2, 3, 4, 5].some(diff), any = next.some((_, i) => diff(i));
    if (!fresh && !any) return;
    sig = next;
    if (schemaChanged || !places) { defs = new Map(c.schema.map((d) => [d.key, d])); places = buildPlaces(); }
    if (fresh) mount(host);
    if (fresh || schemaChanged) draw(); else update();
    if (profChanged || fresh) loadProfiles();
  };
  const safe = () => { try { check(); } catch (e) { console.error('Trident FR', e); if (box) box.remove(); document.querySelector('details.advanced-settings')?.classList.remove('tfr-on'); clearInterval(tick); } };
  const tick = setInterval(safe, 700);
  document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details.advanced-settings')) safe(); }, true);

  const css = `
.tfr-on>.advanced-search,.tfr-on>.advanced-overrides{display:none!important}
.tfr{container-type:inline-size;margin-top:.6rem;font-size:.9rem}
.tfr button{font:inherit;cursor:pointer}
.tfr-top{display:flex;gap:.5rem;margin-bottom:.5rem}.tfr-top input{flex:1;min-width:0}
.tfr-mode,.tfr-all{background:var(--panel-bg);color:var(--text);border:1px solid var(--panel-border);border-radius:6px;padding:.4rem .8rem}
.tfr-tabs{display:flex;overflow-x:auto;border-bottom:1px solid var(--panel-border);scrollbar-width:thin}
.tfr-tabs button{flex:none;background:none;border:0;border-bottom:2px solid transparent;border-radius:0;color:var(--text-dim);padding:.65rem .7rem;font-weight:500}
.tfr-tabs button[aria-selected=true]{color:var(--text);border-bottom-color:var(--accent)}
.tfr-n{margin-left:.35rem;background:var(--accent);color:var(--on-accent);border-radius:9px;padding:0 .4rem;font-size:.75rem}
.tfr-group{border-bottom:1px solid var(--panel-border);padding:.3rem 0 .6rem}
.tfr-group>summary{font-weight:600;padding:.5rem 0;cursor:pointer}
.tfr-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(9.5rem,42%);gap:0 .6rem;align-items:center;padding:.2rem 0}
.tfr-name{background:none!important;border:0;padding:.35rem 0;text-align:left;color:var(--text);font-weight:400;overflow-wrap:anywhere}
.tfr-name small{display:block;color:var(--text-dim);font-size:.75rem}
.tfr-mod .tfr-name{color:var(--accent-hover);font-weight:600}
.tfr-ctl{display:flex;align-items:center;gap:.35rem;min-width:0}
.tfr-ctl input:not([type=checkbox]),.tfr-ctl select,.tfr-ctl textarea{flex:1;min-width:0;width:0;margin:0}
.tfr-ctl input[type=checkbox]{width:1.2rem;height:1.2rem;margin:.3rem auto .3rem 0}
.tfr-unit{flex:none;width:3.4rem;color:var(--text-dim);font-size:.75rem}
.tfr-undo{flex:none;background:none!important;border:0;color:var(--accent-hover);padding:.2rem .3rem;font-size:1.05rem!important}
.tfr-row[hidden],.tfr-group[hidden]{display:none}.tfr-off .tfr-name,.tfr-off .tfr-ctl input,.tfr-off .tfr-ctl select{opacity:.45}.tfr-undo[hidden],.tfr-unit:empty{display:none}.tfr-ctl select{text-overflow:ellipsis}.tfr-ro{opacity:.7}.tfr textarea{font-family:monospace;font-size:.75rem;resize:vertical}
.tfr-help,.tfr-err{grid-column:1/-1}.tfr-help{color:var(--text-dim);font-size:.82rem;white-space:pre-line;padding:.1rem 0 .5rem}
.tfr-help small{display:block;margin-top:.3rem;overflow-wrap:anywhere}.tfr-lock{color:var(--warning)}
.tfr-err{color:var(--danger);font-size:.8rem}.tfr-bad .tfr-ctl input{border-color:var(--danger)}
.tfr-note{color:var(--text-dim);font-size:.82rem;margin:.6rem 0}
.tfr-banner{border:1px solid var(--warning);border-radius:6px;padding:.6rem .7rem;margin-bottom:.6rem;font-size:.85rem}
.tfr-banner[hidden],.tfr-help[hidden]{display:none}.tfr-banner .tfr-all{margin-top:.5rem}
.tfr :focus-visible{outline:2px solid var(--accent);outline-offset:1px}
@container(min-width:520px){.tfr-tabs{flex-wrap:wrap}}
@container(max-width:519px){.tfr-row{grid-template-columns:minmax(0,1fr) minmax(10.5rem,52%)}.tfr-unit{width:2.6rem}}
@media(max-width:600px){.tfr-ctl input:not([type=checkbox]),.tfr-ctl select,.tfr-top input{font-size:16px}}
`;
  document.head.append(el('style', {}, css));
})();
