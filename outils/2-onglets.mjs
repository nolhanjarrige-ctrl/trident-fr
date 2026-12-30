// Lit Tab.cpp d'Orca : onglets, groupes, unités et limites de chaque réglage.
import fs from 'fs';
const tab=fs.readFileSync('.amont/Tab.cpp','utf8').split('\n'),pc=fs.readFileSync('.amont/PrintConfig.cpp','utf8');
const fnAt=n=>tab.findIndex(l=>l.startsWith(n));
const body=n=>{const s=fnAt(n);let e=s+1;while(tab[e]!=='}')e++;return tab.slice(s,e)};
// definitions
const meta={},sla=new Set();
const fnStart=[...pc.matchAll(/^void PrintConfigDef::(\w+)\(/gm)].map(m=>[m.index,m[1]]);
const un=x=>[...x.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(m=>m[1]).join('');
for(const m of pc.matchAll(/(?:def|def_\w+)\s*=\s*this->add(?:_nullable)?\(\s*"(\w+)"\s*,\s*(\w+)\);([\s\S]*?)(?=\w+\s*=\s*this->add|\n\}\n)/g)){
 const [_,k,ty,b]=m;const fn=fnStart.filter(f=>f[0]<m.index).pop()?.[1]||'';
 const u=/sidetext\s*=\s*(?:L\()?(?:u8)?("[^"]*")/.exec(b);const mi=/->min\s*=\s*(-?[\d.]+)/.exec(b),ma=/->max\s*=\s*(-?[\d.]+)/.exec(b);
 const o={};if(u)o.u=JSON.parse(u[1]);if(mi)o.a=+mi[1];if(ma)o.b=+ma[1];if(!/mode\s*=\s*com(Advanced|Develop|Expert)/.test(b))o.s=1;
 meta[k]=o;if(/sla/i.test(fn))sla.add(k);
}
const all=new Set([...pc.matchAll(/this->add(?:_nullable)?\(\s*"(\w+)"/g)].map(m=>m[1]));
for(const a of ['x','y','z','e'])for(const p of ['speed','acceleration','jerk'])all.add(`machine_max_${p}_${a}`);const used=new Set();const drop=new Set(['compatible_printers','compatible_prints','compatible_printers_condition','compatible_prints_condition']);
const parse=(lines,pages)=>{let pg='',g=null;for(const raw of lines){const l=raw.replace(/^\s*\/\/.*$/,'');if(!l)continue;let m;
 if(m=/add_options_page\(L\("([^"]+)"/.exec(l)){pg=m[1];g=null;}
 if(m=/new_optgroup\(L\("([^"]*)"/.exec(l)){g={p:pg,t:m[1],k:[]};pages.push(g);}
 if(!g||!/append|get_option|create_line|create_single/.test(l))continue;
 for(const q of l.matchAll(/"(\w+)"/g)){const k=q[1];if(all.has(k)&&!used.has(k)&&!drop.has(k)){used.add(k);g.k.push(k)}}
}return pages};
const add=(pages,t,ks)=>{const g=pages.find(x=>x.t===t);if(!g)throw Error(t);for(const k of ks)if(all.has(k)&&!used.has(k)){used.add(k);g.k.push(k)}else if(!all.has(k))console.log('unknown',k)};
const proc=parse(body('void TabPrint::build()'),[]);
const fil=parse(body('void TabFilament::build()'),[]);
const ov={p:'Setting Overrides',t:'Setting Overrides',k:[...all].filter(k=>/^filament_(retract|z_hop|wipe|deretraction|long_retr|travel_slope|ironing)/.test(k)&&!used.has(k))};ov.k.forEach(k=>used.add(k));fil.push(ov);
let mac=[];for(const f of ['void TabPrinter::build_fff()','PageShp TabPrinter::build_kinematics_page()','void TabPrinter::build_unregular_pages('])parse(body(f),mac);
const ax=['x','y','z','e'];
add(mac,'Speed limitation',ax.map(a=>'machine_max_speed_'+a));add(mac,'Acceleration limitation',[...ax.map(a=>'machine_max_acceleration_'+a),'machine_max_acceleration_extruding','machine_max_acceleration_retracting','machine_max_acceleration_travel']);
add(mac,'Jerk limitation',['machine_max_junction_deviation',...ax.map(a=>'machine_max_jerk_'+a)]);
const names=(re)=>[...all].filter(k=>re.test(k)&&!used.has(k)&&!sla.has(k));
add(mac,'Retraction',['retraction_length','retract_restart_extra','retraction_speed','deretraction_speed','retraction_minimum_travel','retract_when_changing_layer','wipe','wipe_distance','retract_before_wipe','retract_after_wipe']);
add(mac,'Z-Hop',['z_hop','z_hop_types','z_hop_when_prime','travel_slope','retract_lift_above','retract_lift_below','retract_lift_enforce'].filter(k=>all.has(k)));
const clean=a=>a.filter(g=>g.k.length);
const L={process:clean(proc),filament:clean(fil),machine:clean(mac)};
const rest=[...all].filter(k=>!used.has(k)&&!sla.has(k));

import PO from 'pofile';
const tr={};for(const f of ['.amont/fr-orcaslicer.po','.amont/fr-pseudorca.po'])for(const i of PO.parse(fs.readFileSync(f,'utf8')).items)if(i.msgstr[0]&&!i.flags.fuzzy&&!i.msgctxt)tr[i.msgid]??=i.msgstr[0];
const hand={'Others':'Autres','Multimaterial':'Multi-matériaux','Setting Overrides':'Rétraction propre au filament','Z contouring':'Contour en Z','Belt purge tower':'Tour de purge (tapis)','Machine frame transforms':'Transformations du repère','Slicing Pipeline Plugin':'Module de tranchage','IDEX/IQEX Configuration':'Configuration IDEX/IQEX','Belt printer':'Imprimante à tapis','Notes':'Notes','Clumping Detection G-code':'G-code de détection d’amas','Support':'Supports','Speed':'Vitesse','Strength':'Résistance','Quality':'Qualité','Overhang speed':'Vitesse des surplombs','Extruder':'Extrudeur','Filament':'Filament','Position':'Position','Brim':'Bordure','Skirt':'Jupe'};
const T=s=>{const r=hand[s]??tr[s];if(!r)console.log('NO FR',s);return r??s};
const out=k=>L[k].map(g=>({p:T(g.p),t:T(g.t),k:g.k}));
const m2={};for(const k in meta)if(Object.keys(meta[k]).length)m2[k]=meta[k];
fs.writeFileSync('.construit/onglets.json',JSON.stringify({process:out('process'),filament:out('filament'),machine:out('machine'),meta:m2,sla:[...sla]}));
console.log(Object.fromEntries(['process','filament','machine'].map(k=>[k,L[k].flatMap(g=>g.k).length])),'sla',sla.size,'meta',Object.keys(meta).length);
