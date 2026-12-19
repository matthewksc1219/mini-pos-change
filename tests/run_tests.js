// Node tests: extract pure logic + i18n from index.html and verify.
const fs=require("fs"),path=require("path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
let pass=0,fail=0;
function ok(name,cond){if(cond){pass++;console.log("PASS",name);}else{fail++;console.log("FAIL",name);}}
function eq(name,a,b){ok(name+" ("+JSON.stringify(a)+"=="+JSON.stringify(b)+")",JSON.stringify(a)===JSON.stringify(b));}

const pure=html.match(/\/\*PURE-START\*\/([\s\S]*?)\/\*PURE-END\*\//)[1];
eval(pure);

// parseMoney
eq("parse 12.5",parseMoneyToCents("12.5"),1250);
eq("parse $1,000",parseMoneyToCents("$1,000"),100000);
eq("parse 0.1",parseMoneyToCents("0.1"),10);
eq("parse bad",parseMoneyToCents("abc"),null);
eq("parse empty",parseMoneyToCents(""),null);
eq("parse 3dp bad",parseMoneyToCents("1.234"),null);
// fmt
eq("fmt 123450",fmt(123450),"HK$1,234.50");
eq("fmt 50",fmt(50),"HK$0.50");
// change breakdown multi-case
function sumPieces(p){return p.reduce((a,x)=>a+x.denom*x.count,0);}
const cases=[0,10,40,90,100,370,9990,12340,50000,86420,100000,199990,1234560];
for(const c of cases){const p=breakChange(c);eq("change sum "+c,sumPieces(p),Math.round(c/10)*10);}
eq("change 370 breakdown",breakChange(370),[{denom:200,count:1},{denom:100,count:1},{denom:50,count:1},{denom:20,count:1}]);
eq("change 864.20 breakdown",breakChange(86420),[{denom:50000,count:1},{denom:10000,count:3},{denom:5000,count:1},{denom:1000,count:1},{denom:200,count:2},{denom:20,count:1}]);
eq("change 1000 note",breakChange(100000),[{denom:100000,count:1}]);
eq("change 0",breakChange(0),[]);
ok("change uses 20 note",breakChange(2000).some(p=>p.denom===2000));
ok("change greedy minimal pieces 990",breakChange(99000).reduce((a,p)=>a+p.count,0)===8);
// totals: basket + discount + service
const items=[{priceCents:1800,qty:2},{priceCents:900,qty:1}];
eq("subtotal",calcTotals(items,0,0,false).total,4500);
eq("10% discount",calcTotals(items,10,0,false),{subtotal:4500,discount:450,service:0,total:4050});
eq("discount amt",calcTotals(items,0,500,false).total,4000);
eq("discount capped",calcTotals(items,0,99999,false).total,0);
eq("service +10%",calcTotals(items,0,0,true),{subtotal:4500,discount:0,service:450,total:4950});
eq("discount then service",calcTotals(items,10,0,true).total,4455);
eq("empty basket",calcTotals([],10,100,true).total,0);
// settlement
const now=Date.now(),key=dayKey(now);
const sales=[
 {id:"1",ts:now,items:[{name:"凍檸茶",qty:2,priceCents:1800}],subtotal:3600,discount:0,service:0,total:3600,method:"cash",paid:5000,change:1400},
 {id:"2",ts:now,items:[{name:"蛋撻",qty:1,priceCents:800}],subtotal:800,discount:80,service:0,total:720,method:"payme",paid:720,change:0},
 {id:"3",ts:now-864e5*2,items:[],subtotal:999,discount:0,service:0,total:999,method:"cash",paid:999,change:0}];
const s=summarize(sales,key);
eq("settlement count",s.count,2);eq("settlement total",s.total,4320);
eq("settlement cash",s.cash,3600);eq("settlement change",s.change,1400);
eq("settlement discount",s.discount,80);eq("settlement byMethod payme",s.byMethod.payme,720);
// stock deduct / restore / low
let prods=[{id:"a",stock:10,low:5},{id:"b",stock:3,low:5},{id:"c",stock:null,low:5}];
prods=applyStock(prods,[{id:"a",qty:3},{id:"c",qty:9}],-1);
eq("stock deduct",prods[0].stock,7);eq("stock untracked",prods[2].stock,null);
prods=applyStock(prods,[{id:"a",qty:3}],+1);eq("stock restore",prods[0].stock,10);
prods=applyStock(prods,[{id:"b",qty:99}],-1);eq("stock floor 0",prods[1].stock,0);
eq("low stock list",lowStock(prods).map(p=>p.id),["b"]);
// bulk import
const bulk=parseBulk("凍檸茶,18,飲品,#e8862e,30\n壞行,abc\n蛋撻,8.5,食品\n,10,食品");
eq("bulk ok count",bulk.items.length,2);eq("bulk errors",bulk.errors,[2,4]);
eq("bulk price cents",bulk.items[1].priceCents,850);eq("bulk stock null",bulk.items[1].stock,null);
// CSV
const csv=salesToCsv(sales);
ok("csv BOM",csv.charCodeAt(0)===0xFEFF);
ok("csv header",csv.includes("total_hkd"));ok("csv row total",csv.includes('"36.00"'));
ok("csv item name",csv.includes("凍檸茶 x2"));
// PIN hash
ok("pin hash stable",pinHash("1234")===pinHash("1234"));
ok("pin hash differs",pinHash("1234")!==pinHash("1235"));
ok("pin hash not plain",!pinHash("1234").includes("1234"));
// i18n completeness
const i18nSrc=html.match(/const I18N=([\s\S]*?);\n\nconst LS_KEY/)[1];
const I18N=eval("("+i18nSrc+")");
const langs=Object.keys(I18N);eq("3 languages",langs.sort(),["en","zh-Hans","zh-Hant"]);
const base=Object.keys(I18N["zh-Hant"]).sort();
for(const l of langs){eq("i18n keys "+l,Object.keys(I18N[l]).sort(),base);
  ok("i18n non-empty "+l,Object.values(I18N[l]).every(v=>typeof v==="string"&&v.length>0));}
console.log("i18n strings per language:",base.length);
// offline / no external resources
ok("no external http src/href",!/src="https?:|href="https?:/.test(html));
ok("no fetch/XHR",!/fetch\(|XMLHttpRequest/.test(html));
ok("localStorage used",html.includes("localStorage"));
ok("aria-live present",html.includes("aria-live"));
ok("speech present",html.includes("speechSynthesis"));
ok("honest disclaimer zh",html.includes("唔收款"));
ok("receipt not invoice",html.includes("唔係正式發票"));
ok("denoms 1000..10 coins",html.includes("100000,50000,10000,5000,2000,1000,500,200,100,50,20,10"));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
