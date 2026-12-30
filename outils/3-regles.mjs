// Convertit les règles d'affichage d'Orca (ConfigManipulation.cpp) en JavaScript.
import fs from 'fs';
const pc=fs.readFileSync('.amont/PrintConfig.cpp','utf8');let s=fs.readFileSync('.amont/ConfigManipulation.cpp','utf8');
const st=s.indexOf('void ConfigManipulation::toggle_print_fff_options');s=s.slice(s.indexOf('{',st)+1,s.indexOf('\n}\n',st));
s=s.replace(/_L\("(?:[^"\\]|\\.)*"\)/g,'""').replace(/(?<!:)\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'');
// enums
const en={};for(const m of pc.matchAll(/\{\s*"([^"]*)"\s*,\s*(?:int\(|static_cast<int>\()?\s*([A-Za-z_][\w:]*)\s*\)?\s*\}/g)){en[m[2]]??=m[1]}
// header (belt, printer) replaced by hand
s=s.slice(s.indexOf('bool have_volumetric_extrusion_rate_slope'));
// drop nested config rewrites
const dropIf=(re)=>{s=s.replace(re,'')};
dropIf(/if\s*\(have_volumetric_extrusion_rate_slope\)\s*config->set_key_value[^;]*;/);
dropIf(/if\s*\(have_volumetric_extrusion_rate_slope_segment_length[\s\S]*?\n    \}/);
dropIf(/if\s*\(!have_multiline_infill_pattern\)\s*\{[\s\S]*?\n        \}/);
dropIf(/if\s*\(has_overhang_reverse_internal_only\)\s*\{[\s\S]*?\n    \}/);
s=s.replace(/if \(const auto \*machine_jd[\s\S]*?\n        \}/,'machine_supports_junction_deviation = num("machine_max_junction_deviation") > 0;');
s=s.replace(/set_option_label\([^;]*;/,'').replace(/std::string printer_type[\s\S]*$/,'line("enable_wrapping_detection", false);');
s=s.replace(/const wxString \w+\s*=[^;]*;/g,'');
s=s.replace(/preset_bundle->printers\.get_edited_preset\(\)\.config\.has\("[^"]*"\)/g,'true').replace(/preset_bundle->printers\.get_edited_preset\(\)\.config\./g,'config->');
// lambdas
s=s.replace(/auto (\w+) = \[[^\]]*\]\(InfillPattern p\)/g,'const $1 = (p) =>');
// getters
const g={ConfigOptionBool:'bool',ConfigOptionInt:'num',ConfigOptionFloat:'num',ConfigOptionPercent:'num',ConfigOptionFloatOrPercent:'num'};
s=s.replace(/config->option<ConfigOptionEnum<[\w:]+>>\(("\w+")\)->value/g,'str($1)').replace(/config->option<(\w+)>\(("\w+")\)->value/g,(m,t,k)=>`${g[t]}(${k})`).replace(/config->option<ConfigOptionPercent>\(("\w+")\)->get_abs_value\(1\.0f\)/g,'(num($1) / 100)');
s=s.replace(/config->opt_enum(?:<[\w:]+>)?\(("\w+")\)/g,'str($1)').replace(/config->opt_bool(?:_nullable)?\(("\w+")[^)]*\)/g,'bool($1)').replace(/config->opt_(?:int|float)(?:_nullable)?\(("\w+")[^)]*\)/g,'num($1)').replace(/config->opt_string\(("\w+")\)/g,'str($1)').replace(/config->has\("\w+"\)/g,'true');
s=s.replace(/for \(auto el : \{([\s\S]*?)\}\)/g,'for (const el of [$1])');
s=s.replace(/^(\s*)(?:const\s+)?(?:auto|bool|int|float|double|SupportType|BrimType|InfillPattern|NoiseType|WipeTowerWallType)\s+(?=\w+\s*=)/gm,'$1let ');
s=s.replace(/(\d\.\d+)f\b/g,'$1').replace(/toggle_line\(/g,'line(').replace(/toggle_field\(/g,'field(').replace(/, (?:-1|variant_index)(?:,[^;]*?)?\);/g,');');
s=s.replace(/\bis_BBL_Printer\b/g,'bbl').replace(/InfillPattern::(ip\w+)/g,'$1');
const missing=new Set();
s=s.replace(/(?<![\w"])(?:([A-Z]\w+)::(\w+)|(ip[A-Z0-9]\w*|sms\w+|bt[A-Z]\w+|dsEnabled))(?![\w"])/g,(m,t,n,x)=>{const k=x||n;const v=en[m]??en[k]??en[t+'::'+n];if(v===undefined){missing.add(m);return m}return JSON.stringify(v)});
console.log('missing',[...missing]);fs.writeFileSync('.construit/regles-impression.js',s);

// Assemble avec les règles écrites à la main (filament, imprimante) du modèle.
const hpp=fs.readFileSync('.amont/PrintConfig.hpp','utf8');const f=hpp.slice(hpp.indexOf('inline bool is_separable_infill_pattern'));
const sep=[...f.slice(0,f.indexOf('return true')).matchAll(/case (ip\w+)/g)].map(m=>en[m[1]]);
fs.writeFileSync('.construit/regles.js',fs.readFileSync('src/regles.modele.js','utf8').replace('/*__REGLES_IMPRESSION__*/',()=>s).replace('/*__SEPARABLES__*/',()=>JSON.stringify(sep)));
