// Assemble traduction + onglets + règles + panneau dans dist/trident-fr.js.
import fs from 'fs';import PO from 'pofile';
const po=[...PO.parse(fs.readFileSync('.amont/fr-orcaslicer.po','utf8')).items,...PO.parse(fs.readFileSync('.amont/fr-pseudorca.po','utf8')).items];
const tr=new Map();for(const i of po)if(i.msgstr[0]&&!i.flags.fuzzy&&!i.msgctxt&&!tr.has(i.msgid))tr.set(i.msgid,i.msgstr[0]);
const cpp=fs.readFileSync('.amont/PrintConfig.cpp','utf8');const labels={},miss=new Set();
const re=/\bL\(\s*((?:"(?:[^"\\]|\\.)*"\s*)+)\)/g;
for(const m of cpp.matchAll(re)){const s=[...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x=>JSON.parse('"'+x[1].replace(/\\'/g,"'").replace(/\\x[0-9a-f]+/gi,'')+'"')).join('');if(tr.has(s))labels[s]=tr.get(s);else miss.add(s);}
const ui={},patterns=[];
for(const l of fs.readFileSync('src/ui.tsv','utf8').split('\n')){if(!l)continue;const [en,fr]=l.split('\t');if(fr===undefined)throw Error(l);(en.includes('{}')?patterns.push([en,fr]):ui[en]=fr);}
patterns.sort((a,b)=>b[0].replace(/\{\}/g,'').length-a[0].replace(/\{\}/g,'').length);
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/trident-fr.js','window.__TRIDENT_FR__='+JSON.stringify({ui,patterns,labels}).replace(/</g,'\\u003c')+';\n'+fs.readFileSync('src/runtime.js','utf8')+'\nwindow.__TRIDENT_LAYOUT__='+fs.readFileSync('.construit/onglets.json','utf8')+';\n'+fs.readFileSync('.construit/regles.js','utf8')+fs.readFileSync('src/panel.js','utf8'));
console.log('ui',Object.keys(ui).length,'pat',patterns.length,'labels',Object.keys(labels).length,'missing',miss.size,'bytes',fs.statSync('dist/trident-fr.js').size);
fs.writeFileSync('.construit/libelles-sans-traduction.txt',[...miss].join('\n'));
const dec=s=>s.replace(/&rsquo;/g,'’').replace(/&ldquo;/g,'“').replace(/&rdquo;/g,'”').replace(/&hellip;/g,'…').replace(/&amp;/g,'&').replace(/&mdash;/g,'—');
const pk=new Set(patterns.map(p=>p[0]));
console.log('Textes pas encore traduits :',fs.readFileSync('.construit/textes-trident.tsv','utf8').split('\n').map(l=>dec(l.split('\t')[1])).filter(s=>!(s in ui)&&!pk.has(s)).join(' | '));
