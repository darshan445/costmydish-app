/** Makes lib/usual-weights.js from lib/server/usda-foods.json. Run from costmydish-marketing: node scripts/usda/usual-weights.mjs */
import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('lib/server/usda-foods.json'));
const {plainName}=await import(process.cwd()+'/lib/dish-rows.js');
const m=new Map();
for (const f of d.foods.filter(f=>f.k)) {
  const names=[[f.n,null],...f.k.map(k=>{const [n,g]=k.split('=');return [n,Number(g)||null]})];
  for(const [n,g] of names){const key=plainName(n); if(!key||m.has(key))continue;
    const cup=f.cup?.[0]??0, one=g??f.one??0; if(!cup&&!one)continue;
    m.set(key,[cup,one,...(f.s&&!g?[Object.fromEntries(Object.entries(f.s))]:[])]);}
}
const q=s=>JSON.stringify(s).replace(/"/g,"'");
const body=[...m].sort((a,b)=>a[0]<b[0]?-1:1).map(([k,v])=>`  ${JSON.stringify(k)}: ${JSON.stringify(v)},`.replace(/"/g,"'")).join('\n');
fs.writeFileSync('lib/usual-weights.js',`/**
 * What everyday ingredients weigh, from the USDA list in lib/server/usda-foods.json: name (as plainName gives it) → [grams in a cup, grams of one, sizes].
 * 0 when USDA has no such weight. Small enough for the browser; made from the foods with everyday names ("k") in that list.
 */
export const USUAL_WEIGHTS = {
${body}
};
`);
console.log(m.size, fs.statSync('lib/usual-weights.js').size);
