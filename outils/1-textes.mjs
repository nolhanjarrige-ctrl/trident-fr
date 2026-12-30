// Liste tous les textes visibles de l'interface de Trident (pour repérer ce qui reste à traduire).
import {createRequire} from 'module';import fs from 'fs';import path from 'path';
const require=createRequire(import.meta.url);const ts=require('typescript');
const out=new Map();const add=(s,f,k)=>{s=s.replace(/\s+/g,' ').trim();if(!/[A-Za-z]{2}/.test(s))return;if(!out.has(s))out.set(s,k+':'+path.basename(f));};
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
for(const f of walk('.amont/trident/web/src').filter(f=>/\.tsx?$/.test(f))){
 const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),99,true,f.endsWith('x')?4:3);
 const v=n=>{
  if(ts.isImportDeclaration(n)||ts.isTypeNode(n))return;
  if(ts.isJsxText(n))add(n.text,f,'J');
  else if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)){
   const p=n.parent;const attr=ts.isJsxAttribute(p)?p.name.getText():'';
   if(attr&&!/title|aria-label|placeholder|alt|label|hint|message|text|note/i.test(attr)){}
   else if(/ /.test(n.text)&&/[a-z]/.test(n.text)||/^[A-Z][a-z]+/.test(n.text))add(n.text,f,'S');}
  else if(ts.isTemplateExpression(n)){let s=n.head.text;n.templateSpans.forEach(x=>s+='{}'+x.literal.text);if(/ /.test(s)||/^[A-Z]/.test(s))add(s,f,'T');}
  ts.forEachChild(n,v)};v(sf)}
fs.writeFileSync('.construit/textes-trident.tsv',[...out].map(([s,k])=>k+'\t'+s).join('\n'));console.log(out.size);
