// Simulação por TEMPO com renascimento. Mede quanto tempo de jogo leva para chegar a cada fase,
// quantas vezes é preciso renascer e até onde se chega em 8 h / 24 h, comparando o ganho de dano do
// toque por nível (7% x 15%). Não usa relíquias (só Essência). Uso: node sim_renascer.js
const fs=require('fs'), vm=require('vm'), path=require('path');
global.window={addEventListener(){},devicePixelRatio:1};
global.document={getElementById:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}}),addEventListener(){},style:{}})};
let src=fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8').replace(/^'use strict';/m,'');
src+="\n;globalThis.__E={enemyHp,bossHp,killGold,heroDps,heroCost,heroBaseCost,totalDps,G,HERO_DEFS,BAL,critChance,critCost,clickDamage,clickDamageAvg,tapCost,doRebirth,essenceGain,essenceMul};";
const sb={window:global.window,document:global.document,performance:{now:Date.now},requestAnimationFrame(){},localStorage:{getItem:()=>null,setItem(){}},Image:function(){},console,Math,Date,JSON};
vm.createContext(sb); vm.runInContext(src,sb);
const X=vm.runInContext('globalThis.__E',sb), G=X.G, B=X.BAL;
const OVERHEAD=0.9, BOSS_INTRO=1.9;                         // morte do monstro + entrada do chefe (segundos)

function hardReset(){ G.gold=0;G.stage=1;G.worldIndex=0;G.bestStage=1;G.runBest=1;G.tapLevel=1;G.critLevel=0;G.essence=0;G.rebirths=0;G.relics={};
  X.G.heroes.kael={unlocked:true,level:1}; X.HERO_DEFS.forEach(d=>{ if(!d.isMain) G.heroes[d.id]={unlocked:false,level:0}; }); }

let TAPSHARE=0;
function buyAll(taps){
  if(TAPSHARE>0){ let guard=0; const budget=G.gold*TAPSHARE; let spent=0; while(guard++<500){ const c=X.tapCost(); if(spent+c>budget) break; spent+=c; G.tapLevel++; } G.gold-=spent; }
  for(let g=0;g<3000;g++){
    let b=null,r0=0;
    X.HERO_DEFS.forEach(d=>{ if(d.isMain||G.stage<d.unlockStage&&!G.heroes[d.id].unlocked) return;
      const s=G.heroes[d.id], c=s.unlocked?X.heroCost(d.id):X.heroBaseCost(d.id);
      if(c>G.gold) return;
      const cur=s.unlocked?X.heroDps(d.id):0; const lv=s.level; s.level=lv+1; const was=s.unlocked; s.unlocked=true;
      const nx=X.heroDps(d.id); s.level=lv; s.unlocked=was;
      const r=(nx-cur)/c; if(r>r0){r0=r;b={t:'h',id:d.id,c};}});
    const ac=X.tapCost();
    if(ac<=G.gold){ const before=X.clickDamage(); G.tapLevel++; const after=X.clickDamage(); G.tapLevel--;
      const r=taps*(after-before)*(1+X.critChance())/ac; if(r>r0){r0=r;b={t:'a',c:ac};} }
    if(X.critChance()<B.critMax){ const cc=X.critCost(); if(cc<=G.gold){ const r=taps*X.clickDamage()*B.critPerLevel/cc; if(r>r0){r0=r;b={t:'c',c:cc};} } }
    if(!b) return;
    G.gold-=b.c;
    if(b.t==='h'){ const s=G.heroes[b.id]; if(!s.unlocked){s.unlocked=true;s.level=1;} else s.level++; }
    else if(b.t==='a') G.tapLevel++; else G.critLevel++;
  }
}
const dpsNow = taps => X.totalDps() + X.clickDamageAvg()*taps;

function simulate(tapMul, taps, wallSec, hours){
  B.tapDmgMul=tapMul; hardReset();
  const T=hours*3600; let t=0; const first={}, runs=[]; let runStart=0, bestEver=1;
  while(t<T){
    buyAll(taps);
    const st=G.stage, boss=st%10===0, dps=dpsNow(taps);
    if(!boss){ t+=X.enemyHp(st)/dps+OVERHEAD; G.gold+=X.killGold(1,st); G.stage++; }
    else {
      const hp=X.bossHp(st);
      if(hp/dps<=B.bossTime){ t+=hp/dps+OVERHEAD+BOSS_INTRO; G.gold+=X.killGold(1,st)*6; G.stage++; }
      else {
        t+=B.bossTime+2.2;                                   // tentou e perdeu
        const fs=t; let reb=false;
        while(hp/dpsNow(taps)>B.bossTime && t<T){
          t+=X.enemyHp(st)/dpsNow(taps)+OVERHEAD; G.gold+=X.killGold(1,st); buyAll(taps);
          if(t-fs>wallSec && X.essenceGain()>=1){ runs.push({fim:G.runBest,dur:t-runStart,ess:X.essenceGain()}); X.doRebirth(); runStart=t; reb=true; break; }
        }
      }
    }
    if(G.stage>G.runBest) G.runBest=G.stage;
    if(G.stage>bestEver){ bestEver=G.stage; for(const m of [20,30,40,50,60,70,80,90,100]) if(bestEver>=m&&first[m]===undefined) first[m]=t; }
  }
  return {tapLevel:G.tapLevel,first,runs,bestEver,essence:G.essence,rebirths:G.rebirths,endRun:G.runBest};
}
const fmtT=s=>s===undefined?'—':(s<90?Math.round(s)+'s':s<5400?Math.round(s/60)+'min':(s/3600).toFixed(1)+'h');

const WALL=15*60;
for (const share of [0,0.25]) { TAPSHARE=share;
 console.log('\n######## ATIVO 4 toques/s | '+Math.round(share*100)+'% do ouro vai pro toque | renasce após 15 min travado ########');
 const res={}; for (const m of [1.07,1.15]) res[m]=simulate(m,4,WALL,24);
 console.log('fase | 7%      | 15%');
 for (const f of [20,30,40,50,60,80,100]) console.log(String(f).padStart(4),'|',fmtT(res[1.07].first[f]).padStart(7),'|',fmtT(res[1.15].first[f]).padStart(7));
 for (const m of [1.07,1.15]) { const r=res[m]; console.log((m===1.07?'7% ':'15%')+' 24h: melhor fase',r.bestEver,'| renasc.',r.rebirths,'| Essência',r.essence,'| nível toque final',r.tapLevel,'| rodadas:',r.runs.slice(0,6).map(x=>x.fim+'/'+fmtT(x.dur)).join(' ')); }
}
