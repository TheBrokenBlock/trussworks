"use strict";
/* TrussWorks stress harness (2027-01-01 overnight): large structures,
   fire+bombs+wind combined, long-run NaN stability, step timing.
   Same DOM-stub loader as run-tests.js; drives the real solver. */
const fs=require("fs"),vm=require("vm"),path=require("path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function makeEl(){const el={style:{},dataset:{},children:[],value:"",textContent:"",innerHTML:"",
 classList:{add(){},remove(){},toggle(){},contains(){return false}},
 addEventListener(){},append(){},appendChild(){},click(){},
 querySelector(){return makeEl()},querySelectorAll(){return[]},
 getBoundingClientRect(){return{width:1000,height:700}},
 getContext(){return new Proxy({},{get:(t,p)=>p==="createLinearGradient"?()=>({addColorStop(){}}):p==="measureText"?()=>({width:10}):()=>{},set:()=>true})},
 setPointerCapture(){},focus(){}};return el;}
const els={},store={};
const sandbox={console,Math,JSON,Date,performance,setTimeout,clearTimeout,setInterval:()=>0,
 requestAnimationFrame:()=>0,
 localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},
 document:{querySelector:s=>els[s]||(els[s]=makeEl()),querySelectorAll:()=>[],
  createElement:()=>makeEl(),activeElement:{tagName:"BODY"}},
 window:{addEventListener(){},devicePixelRatio:1},navigator:{},
 Blob:function(){},URL:{createObjectURL:()=>"",revokeObjectURL(){}},
 prompt:()=>"test",btoa:s=>Buffer.from(s,"binary").toString("base64"),
 atob:s=>Buffer.from(s,"base64").toString("binary"),escape,unescape};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(js,sandbox);
const TW=sandbox.TrussWorks,S=TW.S;
let fail=0;
function check(name,cond,extra){console.log((cond?"  ok  ":"FAIL  ")+name+(extra?" — "+extra:""));if(!cond)fail++;}
function reset(){S.nodes=[];S.members=[];S.weights=[];S.level=null;S.mode="sandbox";
 S.dim=2;S.physics="simple";S.failure="snap";S.fatigue=false;S.wind=0;S.gust=false;
 S.collision=false;S.testing=false;S.sim=null;S.ropes=[];S.paused=false;S.timeScale=1;
 S.selObject=null;S.fireSpread=true;S.fireIntensity=1;S.charges=[];S.bombRadius=3;S.bombPower=1;
 S.selected.clear();S.selMembers.clear();}
function finite(sim){return sim.nodes.every(n=>isFinite(n.x)&&isFinite(n.y)&&isFinite(n.z)&&
 Math.abs(n.x)<1e4&&Math.abs(n.y)<1e4)&&sim.weights.every(w=>isFinite(w.x)&&isFinite(w.y));}
function timed(sim,seconds){const steps=Math.round(seconds*60);const t0=performance.now();
 for(let i=0;i<steps;i++)TW.simStep(sim,1/60);
 const ms=performance.now()-t0;return{ms,perStep:ms/steps};}

/* ---- 1. large lattice tower: 12 wide x 30 tall, triangulated ---- */
console.log("== large structure ==");
{
 reset();
 const W=12,H=30,ids=[];
 for(let y=0;y<=H;y++){ids.push([]);
  for(let x=0;x<=W;x++)ids[y].push(TW.addNode(x*2,y*2,0,y===0).id);}
 for(let y=0;y<=H;y++)for(let x=0;x<W;x++)TW.addMember(ids[y][x],ids[y][x+1],y%3?"steel":"wood");
 for(let y=0;y<H;y++)for(let x=0;x<=W;x++){TW.addMember(ids[y][x],ids[y+1][x],"steel");
  if(x<W)TW.addMember(ids[y][x],ids[y+1][x+1],"steel");}
 console.log("  nodes="+S.nodes.length+" members="+S.members.length);
 const sim=TW.makeSim();const r=timed(sim,10);
 check("large lattice 10s: finite, no NaN",finite(sim));
 check("large lattice: still standing (top node high)",
   Math.max(...sim.nodes.map(n=>n.y))>50,"topY="+Math.max(...sim.nodes.map(n=>n.y)).toFixed(1)+" broken="+sim.brokenCount);
 console.log("  step time: "+r.perStep.toFixed(2)+" ms/step ("+sim.members.length+" members, 10s sim in "+r.ms.toFixed(0)+"ms wall)");
 check("large lattice step < 25ms on slow CI VM (16.7ms frame budget target on real device)",r.perStep<25,r.perStep.toFixed(2)+"ms");
}

/* ---- 2. fire + bombs + gusting wind combined, advanced physics ---- */
console.log("== combined destruction ==");
{
 reset();S.physics="advanced";S.fatigue=true;S.wind=25;S.gust=true;S.collision=true;
 TW.loadExample("tower",true);
 const sim=TW.makeSim();
 for(let i=0;i<60;i++)TW.simStep(sim,1/60);
 const woods=sim.members.filter(m=>m.mat==="wood");
 woods.slice(0,6).forEach(m=>TW.igniteMember(sim,m));
 TW.placeCharge(sim,4,1);TW.placeCharge(sim,10,1);
 /* placeCharge signature may differ; fall back to charges array */
 if(!sim.charges.length){sim.charges.push({id:9001,x:4,y:1,z:0,radius:4,power:1.5},
   {id:9002,x:10,y:1,z:0,radius:4,power:1.5});}
 TW.detonateAll(sim);
 const r=timed(sim,20);
 check("fire+bombs+wind 20s advanced: finite, no NaN",finite(sim));
 console.log("  broken="+sim.brokenCount+"/"+sim.initialMembers+
   " particles="+sim.particles.length+" debris="+sim.debris.length+
   " step="+r.perStep.toFixed(2)+"ms");
 check("particle pool capped",sim.particles.length<=TW.PARTICLE_CAP,
   sim.particles.length+"<="+TW.PARTICLE_CAP);
 const v=TW.standingVerdict(sim);
 console.log("  verdict: "+JSON.stringify(v));
}

/* ---- 3. long-run stability: bridge + truck-weight, 120 s ---- */
console.log("== long run ==");
{
 reset();TW.loadExample("bridge",true);
 S.weights.push({id:9999,x:8,y:5.2,z:0,mass:1500,r:0.55});
 const sim=TW.makeSim();let ok=true;
 for(let chunk=0;chunk<12;chunk++){timed(sim,10);if(!finite(sim)){ok=false;break;}}
 check("120s long run: finite throughout",ok,"broken="+sim.brokenCount);
}

/* ---- 4. many objects: 40 stacked cars/weights ---- */
console.log("== object pile ==");
{
 reset();S.collision=true;TW.loadExample("bridge",true);
 for(let i=0;i<40;i++)S.weights.push({id:8000+i,x:4+(i%8)*1.2,y:6+Math.floor(i/8)*1.4,z:0,
   mass:900,r:0.85,kind:"car"});
 const sim=TW.makeSim();const r=timed(sim,10);
 check("40 cars 10s: finite, no NaN",finite(sim),"broken="+sim.brokenCount);
 console.log("  step time: "+r.perStep.toFixed(2)+" ms/step");
}

console.log(fail?("\n"+fail+" FAILURES"):"\nall stress checks passed");
process.exit(fail?1:0);
