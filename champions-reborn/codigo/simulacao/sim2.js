const fs=require('fs'), vm=require('vm');
global.window={addEventListener(){},devicePixelRatio:1,innerWidth:900,innerHeight:1600};
global.document={getElementById:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}}),addEventListener(){},style:{}})};
global.performance={now:()=>Date.now()};
global.requestAnimationFrame=()=>{};
global.localStorage={getItem:()=>null,setItem(){}};
global.Image=function(){this.src='';this.complete=false;};
let src=fs.readFileSync(require('path').join(__dirname,'..','core.js'),'utf8').replace(/^'use strict';/m,'');
src+="\n;globalThis.__E={enemyHp,bossHp,isBossSt,killGold,heroDps,heroCost,totalDps,tapDmg,tapCost,bossTime,G,HERO_DEFS,BAL,critChance,critCost,clickDamage,clickDamageAvg,mainUpgradeCost};";
const sb={window:global.window,document:global.document,performance:global.performance,requestAnimationFrame:global.requestAnimationFrame,localStorage:global.localStorage,Image:global.Image,console,Math,Date,JSON};
vm.createContext(sb); vm.runInContext(src,sb);
const X=vm.runInContext('globalThis.__E',sb), {G,HERO_DEFS}=X;
const TAPS=4;
console.log('=== CONFIG APLICADA ===');
console.log('HP base', X.BAL.hpBase, '| crescimento', X.BAL.hpGrowth, '| chefe x', X.BAL.bossMult, '| tempo chefe', X.BAL.bossTime+'s');
console.log('fase 1 hp:', X.enemyHp(1), '| dano clique nv1:', X.clickDamage(), '| critico', (X.critChance()*100)+'%');
console.log('cliques p/ matar fase 1:', Math.ceil(X.enemyHp(1)/X.clickDamageAvg()));

function buy(st){let b=null,r0=0;
 HERO_DEFS.forEach(d=>{ if(d.isMain||st<d.unlockStage) return;
   const s=G.heroes[d.id], c=s.unlocked?X.heroCost(d.id):d.baseCost;
   if(c>G.gold)return;
   const cur=s.unlocked?X.heroDps(d.id):0, nx=s.unlocked?d.baseDps*Math.pow(d.dpsMul,s.level):d.baseDps;
   const r=(nx-cur)/c; if(r>r0){r0=r;b={t:'h',id:d.id,c};}});
 const ac=X.tapCost();
 if(ac<=G.gold){const g=TAPS*(X.clickDamage()*(X.BAL.tapDmgMul-1))*(1+X.critChance())/ac; if(g>r0){r0=g;b={t:'a',c:ac};}}
 if(X.critChance()<X.BAL.critMax){const cc=X.critCost();
   if(cc<=G.gold){const g=TAPS*X.clickDamage()*0.03/cc; if(g>r0){r0=g;b={t:'c',c:cc};}}}
 if(!b)return false; G.gold-=b.c;
 if(b.t==='h'){const s=G.heroes[b.id]; if(!s.unlocked){s.unlocked=true;s.level=1}else s.level++;}
 else if(b.t==='a')G.tapLevel++; else G.critLevel++;
 return true;}

G.gold=0;G.stage=1;G.tapLevel=1;G.critLevel=0;G.mainLevel=1;
const rows=[];
for(let st=1;st<=150;st++){
  let g=0; while(buy(st)&&g++<6000){}
  const hp=st%10===0?X.bossHp(st):X.enemyHp(st);
  const tot=X.totalDps()+X.clickDamageAvg()*TAPS;
  if(st%10===0) rows.push({st,sec:hp/tot,frac:(hp/tot)/X.BAL.bossTime,farm:0});
  G.gold+=X.killGold(hp,st)*(st%10===0?6:1);
}
console.log('\nfase | tempo p/ matar | % dos 20s | veredito');
rows.forEach(r=>{
  const v = r.frac>1.2?'PERDE':(r.frac>0.85?'apertado':'ok');
  console.log(String(r.st).padStart(4),'|',r.sec.toFixed(1).padStart(6)+'s','|',(r.frac*100).toFixed(0).padStart(4)+'%','|',v);
});
const fr=rows.map(r=>r.frac);
console.log(`\nmédia ${(fr.reduce((a,b)=>a+b,0)/fr.length*100).toFixed(0)}% | máx ${(Math.max(...fr)*100).toFixed(0)}% | chefes perdidos: ${fr.filter(f=>f>1.2).length}`);
