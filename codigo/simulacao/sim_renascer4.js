// Simulação por TEMPO com renascimento. Mede quanto tempo de jogo leva para chegar a cada fase,
// quantas vezes é preciso renascer e até onde se chega em 8 h / 24 h, comparando o ganho de dano do
// toque por nível (7% x 15%). Não usa relíquias (só Essência). Uso: node sim_renascer.js
const fs=require('fs'), vm=require('vm'), path=require('path');
global.window={addEventListener(){},devicePixelRatio:1};
global.document={getElementById:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}}),addEventListener(){},style:{}})};
let src=fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8').replace(/^'use strict';/m,'');
src+="\n;globalThis.__E={REBIRTH_COST,goldMul,rebirthCost,enemyHp,bossHp,killGold,heroDps,heroCost,heroBaseCost,heroBuyCost,totalDps,G,HERO_DEFS,BAL,critChance,critCost,clickDamage,clickDamageAvg,tapCost,doRebirth,essenceGain,essenceMul};";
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
      const s=G.heroes[d.id], c=s.unlocked?X.heroCost(d.id):X.heroBuyCost(d.id);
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

let saving=false;
function simulate(tapMul, taps, wallSec, hours){
  B.tapDmgMul=tapMul; hardReset();
  const T=hours*3600; let t=0; const first={}, runs=[]; let runStart=0, bestEver=1;
  while(t<T){
    if(!saving) buyAll(taps);
    const st=G.stage, boss=st%10===0, dps=dpsNow(taps);
    if(!boss){ t+=X.enemyHp(st)/dps+OVERHEAD; G.gold+=X.killGold(1,st)*X.goldMul(); G.stage++; }
    else {
      const hp=X.bossHp(st);
      if(hp/dps<=B.bossTime){ t+=hp/dps+OVERHEAD+BOSS_INTRO; G.gold+=X.killGold(1,st)*6*X.goldMul(); G.stage++; }
      else {
        t+=B.bossTime+2.2;                                   // tentou e perdeu
        const fs=t; let reb=false;
        while(hp/dpsNow(taps)>B.bossTime && t<T){
          t+=X.enemyHp(st)/dpsNow(taps)+OVERHEAD; G.gold+=X.killGold(1,st)*X.goldMul(); if(!saving) buyAll(taps);
          if(t-fs>wallSec && X.essenceGain()>=1){ saving=true; if(G.gold>=X.rebirthCost()){ runs.push({fim:G.runBest,dur:t-runStart,custo:X.rebirthCost(),espera:t-fs}); X.doRebirth(); saving=false; runStart=t; reb=true; break; } }
        }
      }
    }
    if(G.stage>G.runBest) G.runBest=G.stage;
    if(G.stage>bestEver){ bestEver=G.stage; for(const m of [20,30,40,50,60,70,80,90,100]) if(bestEver>=m&&first[m]===undefined) first[m]=t; }
  }
  return {tapLevel:G.tapLevel,first,runs,bestEver,essence:G.essence,rebirths:G.rebirths,endRun:G.runBest};
}
const fmtT=s=>s===undefined?'—':(s<90?Math.round(s)+'s':s<5400?Math.round(s/60)+'min':(s/3600).toFixed(1)+'h');


// Estratégia "renascer sempre que der": ao chegar na fase 31 (ou no alvo), junta ouro até pagar o custo.
function voluntario(alvo,horas,taps){
  B.tapDmgMul=1.07; B.heroDpsFactor=0.45; hardReset(); saving=false; let t=0, runStart=0; const runs=[];
  while(t<horas*3600 && runs.length<14){
    buyAll(taps); const st=G.stage, boss=st%10===0, dps=dpsNow(taps);
    if(G.stage>G.runBest) G.runBest=G.stage;
    if(G.runBest>=alvo && X.essenceGain()>=1){
      // juntar ouro matando monstros da fase atual (sem comprar)
      const w0=t; let guard=0;
      while(G.gold<X.rebirthCost() && guard++<100000){ t+=X.enemyHp(Math.max(1,G.stage-(boss?1:0)))/dpsNow(taps)+OVERHEAD; G.gold+=X.killGold(1,Math.max(1,G.stage-(boss?1:0)))*X.goldMul(); }
      runs.push({fase:G.runBest,dur:t-runStart,espera:t-w0,custo:X.rebirthCost(),ouroDps:Math.round(dpsNow(taps))}); X.doRebirth(); runStart=t; continue; }
    if(!boss){ t+=X.enemyHp(st)/dps+OVERHEAD; G.gold+=X.killGold(1,st)*X.goldMul(); G.stage++; }
    else { const hp=X.bossHp(st); let g2=0; while(hp/dpsNow(taps)>B.bossTime && g2++<5000){ t+=X.enemyHp(st)/dpsNow(taps)+OVERHEAD; G.gold+=X.killGold(1,st)*X.goldMul(); buyAll(taps);} t+=hp/dpsNow(taps)+OVERHEAD+BOSS_INTRO; G.gold+=X.killGold(1,st)*6*X.goldMul(); G.stage++; }
  }
  return runs;
}
const mults=[1.3,1.2,1.1];
for (const alvo of [31,40]) {
  console.log('\n=== Renascendo sempre que chegar na fase '+alvo+' e juntar o custo (3M no 1º) ===');
  console.log('Tempo TOTAL da rodada (chegar à fase + juntar ouro):');
  const res={}; for(const m of mults){ X.REBIRTH_COST.mul=m; res[m]=voluntario(alvo,60,4); }
  console.log('  #  |'+mults.map(m=>(' x'+m).padStart(9)+' ').join('|')+'| custo x1.2 | custo x1.1');
  for(let i=0;i<14;i++){
    const row=mults.map(m=>{const x=res[m][i]; return x?fmtT(x.dur).padStart(9)+' ':'        — ';}).join('|');
    const c=m=>res[m][i]?(res[m][i].custo/1e6).toFixed(1)+'M':'—';
    console.log(String(i+1).padStart(3)+'  |'+row+'| '+c(1.2).padStart(10)+' | '+c(1.1).padStart(9));
  }
}
