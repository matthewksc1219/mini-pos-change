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
// Update-check is the only automatic network call allowed, and only inside its
// marked block: same-origin version.json first, then the raw-GitHub fallback
// for this repo. Everything outside the block keeps the original guard: no
// fetch/XHR/beacon/WS/SSE at all, and no external URL beyond user-tapped wa.me.
const ucBlocks=html.match(/<!-- update-check:start -->[\s\S]*?<!-- update-check:end -->/g)||[];
const uc=ucBlocks[0]||"";
const outside=uc?html.replace(uc,""):html;
ok("update-check block exactly one",ucBlocks.length===1);
ok("no fetch/XHR/beacon/WS/SSE outside update-check",!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/.test(outside));
ok("no version.json/raw-github outside update-check",!/version\.json|raw\.githubusercontent\.com/.test(outside));
const outsideUrls=[...new Set(outside.match(/https?:\/\/[^"' )]+/g)||[])].sort();
ok("external URLs outside update-check wa.me only",JSON.stringify(outsideUrls)===JSON.stringify(["https://wa.me/","https://wa.me/?text="]));
ok("update-check single fetch, no XHR/beacon/WS/SSE",(uc.match(/fetch\(/g)||[]).length===1&&!/XMLHttpRequest|sendBeacon|WebSocket|EventSource/.test(uc));
ok("update-check same-origin version.json first",uc.includes('urls.push("version.json")')&&uc.indexOf('urls.push("version.json")')<uc.indexOf("raw.githubusercontent.com"));
ok("update-check remote fallback is this repo raw version.json",uc.includes('REPO="matthewksc1219/mini-pos-change"')&&uc.includes('"https://raw.githubusercontent.com/"+REPO+"/main/version.json"'));
ok("update-check no other external URL",(uc.match(/https?:\/\/[^"' )]+/g)||[]).join(",")==="https://raw.githubusercontent.com/");
ok("update-check fetch sends no data/credentials",uc.includes('fetch(urls[i],{cache:"no-store",credentials:"omit"})')&&!/method:|body:|Authorization/.test(uc));
const versionJson=JSON.parse(fs.readFileSync(path.join(__dirname,"..","version.json"),"utf8"));
ok("version.json matches update-check CUR",uc.includes('CUR="'+versionJson.version+'"'));
ok("localStorage used",html.includes("localStorage"));
ok("aria-live present",html.includes("aria-live"));
ok("speech present",html.includes("speechSynthesis"));
ok("honest disclaimer zh",html.includes("唔收款"));
ok("receipt not invoice zh",html.includes("此為購物記錄，並非正式發票"));
ok("receipt not invoice en",html.includes("not a formal invoice"));
// wa.me is user-tapped link only: no fetch/XHR outside update-check above
// proves no other automatic external calls
ok("denoms 1000..10 coins",html.includes("100000,50000,10000,5000,2000,1000,500,200,100,50,20,10"));

// ---- v2 inventory ----
let inv=[{id:"a",name:"凍檸茶",priceCents:1800,costCents:700,stock:10,low:5,sku:"DRK-001"},
         {id:"b",name:"蛋撻",priceCents:800,costCents:350,stock:3,low:5,sku:"FOD-002"},
         {id:"c",name:"膠袋",priceCents:100,costCents:10,stock:null,low:5}];
eq("inventory value",inventoryValue(inv),{costCents:10*700+3*350,retailCents:10*1800+3*800,counted:2});
let r1=receiveStock(inv,[],{id:"m1",ts:1000,productId:"b",qty:12,costCents:300,supplier:"餅家"});
eq("receive stock qty",r1.products[1].stock,15);
eq("receive updates cost",r1.products[1].costCents,300);
eq("receive move logged",r1.moves[0].type,"receive");
eq("receive move supplier",r1.moves[0].supplier,"餅家");
let r2=adjustStock(r1.products,r1.moves,{id:"m2",ts:2000,productId:"a",counted:8,note:"盤點"});
eq("stocktake counted",r2.products[0].stock,8);
eq("stocktake diff",r2.diff,-2);
eq("stocktake move before/after",[r2.moves[1].before,r2.moves[1].after],[10,8]);
let r3=receiveStock(inv,[],{id:"m3",ts:1,productId:"c",qty:50});
eq("receive untracked becomes tracked",r3.products[2].stock,50);
// stock CSV roundtrip
const stockCsv=stockToCsv(r2.products);
ok("stock csv header",stockCsv.includes("sku"));
const parsedStock=parseStockCsv(stockCsv);
eq("stock csv roundtrip count",parsedStock.items.length,3);
eq("stock csv roundtrip sku",parsedStock.items[0].sku,"DRK-001");
eq("stock csv roundtrip stock",parsedStock.items[0].stock,8);
eq("stock csv bad row",parseStockCsv("sku,name,price_hkd\nX,,abc").errors,[2]);
// ---- v2 members / points ----
eq("points earned floor",pointsEarned(4599,1000),4);
eq("points earned zero rule",pointsEarned(9999,0),0);
eq("points redeem capped by balance",pointsRedeem(30,100,10,100000),{pointsUsed:30,discountCents:300});
eq("points redeem capped by total",pointsRedeem(1000,1000,10,255),{pointsUsed:25,discountCents:250});
eq("points redeem zero value",pointsRedeem(100,50,0,1000),{pointsUsed:0,discountCents:0});
eq("calcTotals extra discount",calcTotals(items,0,0,false,450).total,4050);
const memCsv=membersToCsv([{id:"u1",name:"陳太",phone:"91234567",tier:"gold",discountPct:10,points:120,birthdayMonth:5,note:""}],
  [{memberId:"u1",total:12345}]);
ok("members csv name",memCsv.includes("陳太"));
ok("members csv spent",memCsv.includes("123.45"));
// ---- v2 WhatsApp order message + parse roundtrip ----
const orderItems=[{id:"a",name:"凍檸茶",priceCents:1800,qty:2},{id:"b",name:"蛋撻",priceCents:800,qty:1}];
const msg=buildOrderMessage({shopName:"街坊小店",items:orderItems,totalCents:4400,pickup:"2026-12-19 18:30",
  labels:{greeting:"你好，我想落單：",total:"預計總額",pickup:"取貨時間",orderNo:"訂單編號"}});
ok("wa msg items",msg.includes("凍檸茶 ×2"));
ok("wa msg total",msg.includes("HK$44.00"));
const parsed=parseOrderText(msg,inv);
eq("wa parse roundtrip",parsed.matched.map(i=>[i.name,i.qty]),[["凍檸茶",2],["蛋撻",1]]);
eq("wa parse no unmatched headers",parsed.unmatched,[]);
const messy=parseOrderText("- 凍檸茶 x3\n蛋撻 2件\n神秘商品 ×1\n總額 HK$62",inv);
eq("wa parse messy qty",messy.matched.map(i=>i.qty),[3,2]);
eq("wa parse unmatched honest",messy.unmatched,["神秘商品 ×1"]);
eq("wa parse none",parseOrderText("hello world",inv).matched,[]);
eq("wa link hk prefix",waLink("91234567","你好"),"https://wa.me/85291234567?text="+encodeURIComponent("你好"));
ok("wa link share no phone",waLink("","hi").startsWith("https://wa.me/?text="));
eq("order no format",makeOrderNo(new Date(2026,11,19).getTime(),7),"ST20261219-007");
// ---- v2 receipt ----
const L={appName:"街坊小店一站式",orderNo:"訂單編號",time:"時間",member:"會員",subtotal:"小計",
 memberDiscount:"會員折扣",pointsDiscount:"積分兌換折扣",discount:"折扣",service:"服務費",total:"總額",
 method:"付款方式",paid:"收咗",change:"找續",pointsUsed:"今次用積分",pointsEarned:"今次賺積分",
 pointsBalance:"積分結餘",pickup:"預約取貨",receiptNote:"此為購物記錄，並非正式發票。本工具唔收款、唔接支付。",
 thankYou:"多謝惠顧！",m_cash:"現金"};
const receipt=buildReceipt({orderNo:"ST20261219-001",ts:Date.now(),items:orderItems,subtotal:4400,
 discount:440,memberDiscount:440,pointsDiscount:0,service:0,total:3960,method:"cash",paid:5000,change:1040,
 memberName:"陳太",pointsUsed:0,pointsEarned:3,pointsBalance:123,pickup:""},
 {name:"街坊小店",address:"屯門",phone:"91234567"},L);
ok("receipt shop",receipt.includes("街坊小店"));
ok("receipt order no",receipt.includes("ST20261219-001"));
ok("receipt member discount",receipt.includes("會員折扣"));
ok("receipt points",receipt.includes("積分結餘：123"));
ok("receipt disclaimer exact",receipt.includes("此為購物記錄，並非正式發票"));
ok("receipt change breakdown",receipt.includes("HK$10 × 1"));
// ---- v2 backup migration + secret stripping ----
const oldBackup={app:"small-shop-cashier",version:1,products:[{id:"a",name:"凍檸茶",priceCents:1800,stock:5}],sales:[]};
const mig=migrateBackup(oldBackup);
eq("migrate v1 members empty",mig.members,[]);
eq("migrate v1 product defaults",[mig.products[0].sku,mig.products[0].costCents,mig.products[0].supplier],["",0,""]);
eq("migrate v1 settings defaults",mig.settings.pointsEveryCents,1000);
eq("migrate bad backup",migrateBackup({products:"x"}),null);
const stripped=stripSecrets({products:[],apiKey:"EXAMPLE-REDACTED",nested:{pinHash:"h123",ok:1},aiKeys:[{key:"x"}]});
ok("strip apiKey",!("apiKey" in stripped));
ok("strip nested pinHash",!("pinHash" in stripped.nested));
ok("strip keeps normal",stripped.nested.ok===1);
// ---- v2 anonymised AI summary ----
const anon=anonymizedSummary(
 [{ts:now,total:4400,memberName:"陳太",items:[{name:"凍檸茶",cat:"飲品",priceCents:1800,qty:2}]},
  {ts:now,total:800,items:[{name:"蛋撻",cat:"食品",priceCents:800,qty:1}]}],inv);
eq("anon sale count",anon.saleCount,2);
eq("anon total",anon.totalCents,5200);
ok("anon no member name",!JSON.stringify(anon).includes("陳太"));
ok("anon categories",anon.byCategory[0].cat==="飲品");
// v2 UI presence
for(const id of ["memberSel","pointsUse","waGenBtn","waParseBtn","ordersBox","invReceiveBtn","stBtn","mbSave","shopSaveBtn","aiSummaryBtn","receiptWaBtn"])
  ok("ui #"+id,html.includes('id="'+id+'"'));
ok("ai consent gate",html.includes("aiConsent"));
ok("member privacy consent text",html.includes("先取得客人同意"));
ok("wa terms text",html.includes("WhatsApp 官方條款"));
// ad-free edition: no ad slot / AdSense / paid ad-removal toggle anywhere in code
ok("no adsense or ad slot",!/adsense|adSlot|adslot/i.test(html));
ok("no ad-free toggle or demo i18n",!/setAdFree|adFreeDemo|adDemo|\badClose\b/.test(html));
ok("no ad demo / paywall wording",!/廣告示範|示範位|去廣告|付費版|premium|monetiz/i.test(html));
const legacyMig=migrateBackup({products:[],sales:[],settings:{pointsEveryCents:500,adFreeDemo:true}});
ok("legacy ad setting stripped on migrate",!("adFreeDemo" in legacyMig.settings)&&legacyMig.settings.pointsEveryCents===500);

// v2.1 encrypted backup + CSV formula guard
ok("csv formula guard =",membersToCsv([{id:"u9",name:"=HYPERLINK(\"x\")",phone:"+85291234567",tier:"normal",points:0,note:"@cmd"}],[]).includes("'=HYPERLINK"));
ok("csv formula guard phone/note",membersToCsv([{id:"u9",name:"x",phone:"+852",tier:"normal",points:0,note:"-note"}],[]).includes("'+852"));
ok("sales csv formula guard",salesToCsv([{id:"=1",ts:now,items:[{name:"@茶",qty:1}],subtotal:100,discount:0,service:0,total:100,method:"cash",paid:100,change:0}]).includes("'=1"));
ok("ui encrypted backup",html.includes('id="exportEncryptedBtn"')&&html.includes('id="backupPass"'));
(async()=>{
  const plain={app:"small-shop-cashier",version:2,products:[{id:"a",name:"凍檸茶",priceCents:1800,stock:5}],sales:[],
    members:[{id:"m1",name:"SecretMember",phone:"91234567"}],apiKey:"sk-"+"1234567890abcdef1234"};
  const j=await encryptBackup(plain,"correct horse battery");
  ok("encrypted recognised",isEncryptedBackup(j));
  const raw=JSON.stringify(j);
  ok("ciphertext hides member/phone/key",!raw.includes("SecretMember")&&!raw.includes("91234567")&&!raw.includes("sk-1234"));
  const back=await decryptBackup(j,"correct horse battery");
  eq("decrypt round-trip member",back.members[0].name,"SecretMember");
  ok("decrypt strips key",!("apiKey" in back));
  let wrong=false;try{await decryptBackup(j,"wrong passphrase");}catch(e){wrong=true;}
  ok("wrong passphrase rejected",wrong);
  let short=false;try{await encryptBackup(plain,"short");}catch(e){short=true;}
  ok("short passphrase rejected",short);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
