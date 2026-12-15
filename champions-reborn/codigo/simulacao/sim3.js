const fs=require('fs'), vm=require('vm');
global.window={addEventListener(){},devicePixelRatio:1,innerWidth:900,innerHeight:1600};
global.document={getElementById:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}}),addEventListener(){},style:{}})};
global.performance={now:()=>Date.now()};
global.requestAnimationFrame=()=>{};
global.localStorage={getItem:()=>null,setItem(){}};
global.Image=function(){this.src='';this.complete=false;};
let src=fs.readFileSync(require('path').join(__dirname,'..','core.js'),'utf8').replace(/^'use strict';/m,'');
src+="\n;globalThis.__E={enemyHp,bossHp,isBossSt,killGold,heroDps,heroCost,totalDps,G,HERO_DEFS,BAL,critChance,critCost,clickDamage,clickDamageAvg,worldOf,worldNumber,tapCost};";
const sb={window:global.window,document:global.document,performance:global.performance,requestAnimationFrame:global.requestAnimationFrame,localStorage:global.localStorage,Image:global.Image,console,Math,Date,JSON};
vm.createContext(sb); vm.runInContext(src,sb);
const X=vm.runInContext('globalThis.__E',sb), {G,HERO_DEFS}=X;
const TAPS=4;

function buys(st){let b=null,r0=0;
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

G.gold=0;G.stage=1;G.tapLevel=1;G.critLevel=0;
const boss=[]; let farmTotal=0;
for(let st=1;st<=90;st++){
  let g=0; while(buys(st)&&g++<8000){}
  const hp=st%10===0?X.bossHp(st):X.enemyHp(st);
  const tot=X.totalDps()+X.clickDamageAvg()*TAPS;
  let farm=0;
  if(st%10===0){
    // enquanto nao mata o boss, farma monstros da propria fase
    let hpF=hp, totF=tot;
    while(hpF/totF > X.BAL.bossTime && farm<2000){
      farm++;
      G.gold += X.killGold(X.enemyHp(st),st);
      let g2=0; while(buys(st)&&g2++<500){}
      hpF=hp; totF=X.totalDps()+X.clickDamageAvg()*TAPS;
    }
    farmTotal+=farm;
    boss.push({st, sec:hp/totF, frac:(hp/totF)/X.BAL.bossTime, farm, mundo:X.worldNumber(st)});
  }
  G.gold+=X.killGold(hp,st)*(st%10===0?6:1);
}
console.log('mundo| fase | tempo boss | % dos 20s | farm | veredito');
boss.forEach(b=>{
  const v=b.frac>1?'PERDE (farmou)':(b.frac>0.85?'apertado':'ok');
  console.log(String(b.mundo).padStart(5),'|',String(b.st).padStart(4),'|',b.sec.toFixed(1).padStart(8)+'s','|',
    (b.frac*100).toFixed(0).padStart(6)+'%','|',String(b.farm).padStart(4),'|',v);
});
console.log('\nfarm total:',farmTotal);
