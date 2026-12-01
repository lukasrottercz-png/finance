// node tests/porovnat-historii.cjs original.html candidate.html /path/to/private-json YYYY-MM-DD
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
process.env.TZ = 'Europe/Prague';
const [original, candidate, directory, referenceDay] = process.argv.slice(2);
if (!directory || !/^\d{4}-\d{2}-\d{2}$/.test(referenceDay || '')) {
  throw Error('Usage: node tests/porovnat-historii.cjs original.html candidate.html json-directory YYYY-MM-DD');
}
const read = name => JSON.parse(fs.readFileSync(path.join(directory, name + '.json'), 'utf8'));
const records = read('vydaje_data'), recurring = read('trvale_data'), income = read('prijmy_data');
const finance = read('finance_data'), config = read('vydaje_config');
const seed = {lkv3:records, lk_trvale:recurring, lk_prijmy:income, lk_finance_cache:finance,
  vyd_savings_rate:config.savingsRate, vyd_cfg_updated:config.updatedAt, vyd_jitka_claims:config.jitkaClaims,
  vyd_jitka_settlements:config.jitkaSettlements, vyd_jitka_report_sent:config.jitkaReportSent};
const storage = Object.fromEntries(Object.entries(seed).filter(([,v])=>v!==undefined)
  .map(([k,v])=>[k,JSON.stringify(v)]));
storage.vyd_jitka_email=config.jitkaEmail || '';
function compile(file) {
  const html=fs.readFileSync(file,'utf8');
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(m=>!(/\bsrc\s*=/.test(m[1]))).map(m=>new vm.Script(m[2]));
}
function calculate(scripts, month, day) {
  class Clock extends Date {
    constructor(...args) { super(...(args.length?args:[Clock.now()])); }
    static now() { return Date.parse(day+'T12:00:00'); }
  }
  const a=vm.createContext({Date:Clock, localStorage:{ getItem:k=>storage[k]??null,
      setItem:k=>{throw Error('Unexpected storage write: '+k);}},
    document:{getElementById:()=>null,addEventListener(){}}, setTimeout(){}, clearTimeout(){}});
  for(const script of scripts) script.runInContext(a);
  a.katMonth=month;
  const full=a.katMonthData(month,false);
  const sum=records.filter(e=>e.date.startsWith(month)).reduce((acc,e)=>acc+e.amount,0);
  assert.ok(Math.abs(full.bez+full.mim-sum)<0.000001,'Monthly expense total '+month);
  const result={full,filtered:a.katMonthData(month,true),avg:a.katAvg(month,6,a.katMonthBounds().min),
    family:a.famForMonth(month),direct:a.directForMonth(month),budget:a.budgetInfo(),
    tiles:a.nastenkaTiles(),closed:a.monthIsFullySettled(month),income:a.monthlyIncomeTotals()};
  // Compare visible financial figures independently of CSS, icons and spacing.
  function figures(markup) {
    const visible=markup.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
      .replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;|&#xA0;/gi,' ');
    return [...visible.matchAll(/[−+-]?\d+(?:[ \u00a0\u202f]\d{3})*(?:[,.]\d+)?\s*(?:Kč|%)/g)]
      .map(m=>m[0].replace(/\s/g,'')).sort();
  }
  // The six renderers must run. Styling and markup may legitimately change.
  for(const key of ['renderPrehled','renderKat','renderTrvale','renderJitka','renderExport','renderPrijmy'])
    { const view=a[key](); assert.ok(view.length>0,key); result[key]=figures(view); }
  let output='';
  a.prompt=()=>null;
  a.window={open:()=>({document:{write:markup=>{output=markup;},close(){}}})};
  for(const key of ['printMonth','printDirectMonth']) {
    output=''; a[key](month); result[key]=figures(output);
  }
  const values=JSON.stringify([a.exps,a.trvale,a.prijmy,a.finance,a.jitkaClaims,a.jitkaSettlements,a.jitkaReportSent]);
  assert.equal(values,JSON.stringify([records,recurring,income,finance,config.jitkaClaims||{},
    config.jitkaSettlements||{},config.jitkaReportSent||{}]),'Viewing modified records');
  return JSON.parse(JSON.stringify(result));
}
const dates=records.map(e=>e.date.slice(0,7)).sort();
assert.ok(dates.length,'At least one expense required');
const left=compile(original), right=compile(candidate);
let months=0;
const end=[dates.at(-1),referenceDay.slice(0,7)].sort().at(-1);
for(let month=dates[0];month<=end;){
  const day=month===referenceDay.slice(0,7)?referenceDay:month+'-15';
  const base=calculate(left,month,day), next=calculate(right,month,day);
  // Report only the group name on mismatch, never a customer's private records.
  for(const key of Object.keys(base)) assert.ok(JSON.stringify(base[key])===JSON.stringify(next[key]),month+' '+key);
  months++;
  const date=new Date(month+'-15T12:00:00'); date.setMonth(date.getMonth()+1);
  month=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');
}
console.log(JSON.stringify({months,from:dates[0],to:end,lastExpenseMonth:dates.at(-1),expenses:records.length,
  recurring:recurring.length,income:income.length,finance:finance.length}));
