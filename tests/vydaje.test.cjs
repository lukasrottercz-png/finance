/* Run from a repository checkout with Node 20+ (no npm dependencies). */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'vydaje_lukas.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match => !/\bsrc\s*=/.test(match[1])).map(match => match[2]);
process.env.TZ = 'Europe/Prague';
class Clock extends Date {
  constructor(...args) { super(...(args.length ? args : [Clock.now()])); }
  static now() { return Date.parse('2026-06-15T12:00:00+02:00'); }
}
function app(seed = {}) {
  const values = new Map(Object.entries(seed));
  const localStorage = {
    getItem: k => values.get(k) ?? null,
    setItem: (k,v) => values.set(k, String(v)),
    removeItem: k => values.delete(k)
  };
  const ctx = vm.createContext({ Date: Clock, localStorage, console, Blob, TextDecoder,
    document: { getElementById: id => id === 'toast' ? {} : null, addEventListener() {} }, confirm: () => true,
    prompt: () => null, setTimeout() {}, clearTimeout() {} });
  for (const script of scripts) vm.runInContext(script, ctx);
  return ctx;
}
function same(actual, expected) {
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected);
}
function expense(id, amount, catKey, extra = {}) {
  return { id, amount, catKey, date: '2026-06-15', ...extra };
}
test('legacy income, uncertain income and previous salary estimate', () => {
  const a = app();
  assert.equal(a.currentMzda(), null);
  a.prijmy = [{date:'2026-05-01',castka:800},{date:'2026-05-12',castka:50,jisty:false}];
  a.finance = [{date:'2026-05-01',mzda:100},{date:'2026-04-01',mzda:200}];
  same(a.monthlyIncomeTotals(), {'2026-05':800,'2026-04':200});
  same(a.currentMzda(), {value:800,odhad:true});
});
test('daily budget, savings, pace, extraordinary and refundable costs', () => {
  const a = app();
  a.prijmy = [{date:'2026-06-01',castka:10000}];
  a.trvale = [{castka:1000},{castka:444,od:'2026-06-16'}];
  a.exps = [expense('1',240,'deti'),expense('2',400,'deti',{mimoradny:true}),
    expense('3',55,'za_jitku'),expense('4',160,'bydleni',{date:'2026-06-01'})];
  same(a.budgetInfo(), {mzda:10000,odhad:false,trvaleTotal:1000,bezne:400,todayTotal:240,
    mimoradnyTotal:400,cil:3000,limit:6000,dny:16,zbyvaMesic:5600,zbyvaMesicRealne:5200,
    denni:350,dnesZbyva:110,dnuVMesici:30,denVMesici:15,pacePct:50,ocekavano:3000,
    paceDiff:2600,mesicSpentPct:7});
  same(a.nastenkaTiles().map(t => [t.id,t.value]), [['today','110'],['pace','7'],['savings','30']]);
});
test('category breakdown, monthly validity, empty months in average, chart selection', () => {
  const a = app();
  a.exps=[expense('1',200,'deti'),expense('2',100,'deti',{mimoradny:true}),
    expense('3',60,'deti',{date:'2026-04-08'})];
  a.trvale=[{od:'2026-06-30',do:'2026-06-30',castka:90,kat:'Rodina'}];
  const d=a.katMonthData('2026-06',true);
  same([d.bez,d.mim,d.trv,d.byCat.deti.total],[200,100,90,290]);
  assert.equal(a.katMonthData('2026-06',false).byCat.deti.total,390);
  same(a.katAvg('2026-06',6,'2026-04'),{n:2,total:30,byCat:{deti:30}});
  assert.equal(a.katAvg('2026-04',6,'2026-04'),null);
  const chart=a.katChart(a.katMonthBounds());
  for(const month of ['04','05','06']) assert.ok(chart.includes('2026-'+month));
  a.katPick('2026-05'); assert.equal(a.katMonth,'2026-05');
});
test('family accounts, direct payments, split boundaries, snapshot and reopening', () => {
  const a=app();
  for(const [input,expected] of [[undefined,50],[-1,50],[101,50],['30',50],[0,0],[100,100]])
    assert.equal(a.splitPctOf({splitPct:input}),expected);
  a.exps=[expense('1',200,'deti',{shared:true,splitPct:25,rodinny:true}),
    expense('2',80,'za_jitku'),expense('3',70,'deti',{rodinny:true}),
    expense('4',20,'bydleni',{rodinny:true}),expense('5',40,'prispevek_deti'),
    expense('6',10,'jitka_navic')];
  a.trvale=[{kat:'Rodina',castka:30,rodinne:true}];
  const f=a.famForMonth('2026-06');
  same([f.total,f.otherTotal,a.directForMonth('2026-06').total],[100,20,50]);
  a.setJitkaClaim('2026-06','320,00');
  a.settleMonth('2026-06');
  same(a.jitkaSettlements['2026-06'],{baseShare:50,zBase:80,claimM:320,netM:-30,settledAt:'2026-06-15'});
  assert.equal(a.monthIsFullySettled('2026-06'),true);
  a.exps[0].amount=1000;
  assert.ok(a.renderJitka().includes(a.fmt(30)));
  a.unsettleMonth('2026-06');
  assert.equal(a.monthIsFullySettled('2026-06'),false);
  same(a.jitkaSettlements,{});
});
test('three-way merge preserves peer additions, deletions and local edits', () => {
  const a=app();
  const x={id:'1',amount:1}, y={id:'2'}, z={id:'3'}, local={...x,amount:2}, remote={...x,amount:3};
  same(a.mergeArrays([local],[x,y],[remote,y,z]),[local,z]);
  same(a.mergeArrays([x],[x],[]),[]);
  same(a.mergeArrays([],[x],[remote]),[remote]);
  same(a.mergeArrays([x,y],null,[remote]),[remote,y]);
  same(a.mergeArrays([{amount:20}],null,[{amount:20}]),[{amount:20}]);
});
test('Drive read can write merged records, unchanged remote stays untouched', async () => {
  const a=app(); const writes=[];
  a.driveReadJSON=async () => ({exists:true,data:[{id:'2'}]});
  a.driveWriteJSON=async (key,rows) => writes.push([key,rows]);
  const merged=await a.driveSyncArray('mock',()=>[{id:'1'}],false);
  same(merged,[{id:'2'},{id:'1'}]); assert.equal(writes.length,1);
  a.driveReadJSON=async () => ({exists:true,data:merged});
  await a.driveSyncArray('mock',()=>merged,false);
  assert.equal(writes.length,1);
});
test('archived repository data loads offline without migrating records', () => {
  const read = name => fs.readFileSync(path.join(root,name+'_data.json'),'utf8');
  const raw=read('vydaje');
  const a=app({lkv3:raw,lk_trvale:read('trvale'),lk_finance_cache:read('finance')});
  assert.equal(a.exps.length,79);
  for(const [month,sum] of Object.entries({'2026-04':14552,'2026-05':39387.6,'2026-06':17889})) {
    const d=a.katMonthData(month,false);
    assert.ok(Math.abs(d.bez+d.mim-sum)<0.000001);
  }
  for(const render of ['renderPrehled','renderKat','renderTrvale','renderJitka','renderExport','renderPrijmy'])
    assert.ok(a[render]().length>0,render);
  same(a.exps,JSON.parse(raw));
  assert.equal(a.localStorage.getItem('lkv3'),raw);
});
test('monthly reports retain totals, print action and prepared email', () => {
  const a=app();
  a.exps=[expense('1',120,'deti',{shared:true}),expense('2',41,'prispevek_deti')];
  let report='';
  a.window={open:()=>({document:{write: value => { report=value; },close() {}}})};
  a.jitkaEmail='test@example.invalid';
  a.printMonth('2026-06');
  assert.ok(report.includes(a.fmt(60))); assert.ok(report.includes('window.print()'));
  a.printDirectMonth('2026-06');
  assert.ok(report.includes(a.fmt(41))); assert.ok(report.includes('mailto:test@example.invalid'));
  a.toggleReportSent('2026-06'); assert.equal(a.jitkaReportSent['2026-06'],'2026-06-15');
  a.toggleReportSent('2026-06'); same(a.jitkaReportSent,{});
});
test('CSV export bytes, duplicate import, fallback category and optional legacy columns', async () => {
  const a=app();
  a.exps=[expense('1',140,'deti',{rodinny:true})];
  let output;
  a.URL={createObjectURL: blob => { output=blob; return 'blob:mock'; }};
  a.document.createElement=()=>({click() {}});
  a.exportCSV();
  const raw=Buffer.from(await output.arrayBuffer());
  assert.equal(raw.subarray(0,3).toString('hex'),'efbbbf');
  assert.equal(raw.toString('utf8').slice(1),'datum;kategorie;podkategorie;castka;poznamka;sdileno_jitka;vyuctovano;rodinny\n2026-06-15;Děti;;140;;ne;ne;ano');
  a.FileReader=class { readAsArrayBuffer(value) { this.onload({target:{result:value}}); } };
  const input={files:[Buffer.concat([raw,Buffer.from('\n2026-06-01;Neznámá;;12.50\n2026-06-01;Děti;;0')])]};
  a.handleImport(input);
  assert.equal(a.exps.length,2);
  assert.equal(a.exps[1].amount,12.5); assert.equal(a.exps[1].catKey,'ostatni');
  assert.equal(a.exps[1].shared,false);
});
function fields(a, entries) {
  const elements=Object.fromEntries(Object.entries(entries).map(([id,value])=>[id,{value,style:{}}]));
  a.document.getElementById=id => elements[id] || (id==='toast'?{}:null);
  return elements;
}
test('expense form validation, storage, search, editing and deletion', () => {
  const a=app();
  const form=fields(a,{amt:'0',dt:'2026-06-15',note:'Školní výlet',splitPct:'25'});
  a.selCat='deti'; a.selShared=true; a.doSave(); assert.equal(a.exps.length,0);
  form.amt.value='150.50'; a.doSave();
  const id=a.exps[0].id;
  same(JSON.parse(a.localStorage.getItem('lkv3')),[{id,amount:150.5,catKey:'deti',subcat:'',
    note:'Školní výlet',date:'2026-06-15',shared:true,mimoradny:false,rodinny:false,splitPct:25}]);
  assert.ok(a.expMatches(a.exps[0],'vylet deti'));
  a.editExpId=id; form.amt.value='20'; a.doSave();
  same(a.exps.map(e=>[e.id,e.amount]),[[id,20]]);
  a.toggleRodinnyInline(id); assert.equal(a.exps[0].rodinny,true);
  a.delExp(id); same(a.exps,[]);
});
test('old recurring payment splits when family designation changes', () => {
  const a=app();
  a.trvale=[{id:'old',nazev:'A',kat:'Rodina',castka:200,od:'2026-04-01',do:'',rodinne:false}];
  const el=fields(a,{t_nazev:'A',t_castka:'300',t_kat:'Rodina',t_od:'2026-04-01',t_do:'',
    t_rodinne:'','trvale-page':'','home-page':''});
  el.t_rodinne.classList={contains:()=>true};
  a.editTrvalaIdx=0; a.saveTrvala();
  assert.equal(a.trvale[0].do,'2026-05-31'); assert.equal(a.trvale[1].od,'2026-06-01');
  assert.equal(a.famForMonth('2026-05').recur,0); assert.equal(a.famForMonth('2026-06').recur,300);
  same(JSON.parse(a.localStorage.getItem('lk_trvale')),JSON.parse(JSON.stringify(a.trvale)));
});
test('income form preserves ID on edit and excludes occasional payments from budget', () => {
  const a=app();
  const form=fields(a,{p_castka:'130',p_label:'Test',p_date:'2026-06-02','home-page':'','prijem-page':''});
  a.selPrijemJisty=true; a.savePrijem(); const id=a.prijmy[0].id;
  form.p_castka.value='95'; a.editPrijemIdx=0; a.selPrijemJisty=false; a.savePrijem();
  same(a.prijmy,[{id,date:'2026-06-02',label:'Test',castka:95,jisty:false}]);
  same(a.monthlyIncomeTotals(),{}); a.deletePrijem(0); same(a.prijmy,[]);
});
test('config timestamp tie selects Drive, stale config ignored, missing finance keeps cache',async()=>{
  const a=app({vyd_cfg_updated:'12',lk_finance_cache:'[{"mzda":100}]'});
  a.isConnected=()=>true;
  let remote={updatedAt:11,savingsRate:5};
  a.driveReadJSON=async()=>({exists:true,data:remote});
  await a.ghLoadCfg(); assert.equal(a.savingsRate,30);
  remote={updatedAt:12,savingsRate:17,jitkaClaims:{'2026-06':10}};
  await a.ghLoadCfg(); assert.equal(a.savingsRate,17); same(a.jitkaClaims,{'2026-06':10});
  a.driveReadJSON=async()=>({exists:false}); await a.ghLoadFinance(); same(a.finance,[{mzda:100}]);
});
