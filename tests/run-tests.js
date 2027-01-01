"use strict";
/* Headless tests for TrussWorks physics/logic. Stubs the DOM, loads the
   real inline script from index.html, drives the real solver. */
const fs=require("fs"),vm=require("vm"),path=require("path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];

function makeEl(){
 const el={
  style:{},dataset:{},children:[],value:"",textContent:"",innerHTML:"",
  classList:{add(){},remove(){},toggle(){},contains(){return false}},
  addEventListener(){},append(){},appendChild(){},click(){},
  querySelector(){return makeEl()},querySelectorAll(){return[]},
  getBoundingClientRect(){return{width:1000,height:700}},
  getContext(){return new Proxy({},{get:(t,p)=>{
     if(p==="createLinearGradient")return()=>({addColorStop(){}});
     if(p==="measureText")return()=>({width:10});
     return()=>{};
  },set:()=>true})},
  setPointerCapture(){},focus(){}
 };
 return el;
}
const els={};
const store={};
const sandbox={
 console,Math,JSON,Date,performance,setTimeout,clearTimeout,setInterval:()=>0,
 requestAnimationFrame:()=>0,
 localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},
 document:{
   querySelector:s=>els[s]||(els[s]=makeEl()),
   querySelectorAll:()=>[],
   createElement:()=>makeEl(),
   activeElement:{tagName:"BODY"}
 },
 window:{addEventListener(){},devicePixelRatio:1},
 navigator:{},Blob:function(){},URL:{createObjectURL:()=>"",revokeObjectURL(){}},
 prompt:()=>"test",btoa:s=>Buffer.from(s,"binary").toString("base64"),
 atob:s=>Buffer.from(s,"base64").toString("binary"),
 escape,unescape
};
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
vm.runInContext(js,sandbox);
const TW=sandbox.TrussWorks;
if(!TW){console.error("FAIL: TrussWorks API not exposed");process.exit(1);}
const S=TW.S;
let pass=0,fail=0;
function check(name,cond,extra){
 if(cond){pass++;console.log("  ok  "+name+(extra?" — "+extra:""));}
 else{fail++;console.log("FAIL  "+name+(extra?" — "+extra:""));}
}
function reset(dim){
 S.nodes=[];S.members=[];S.weights=[];S.level=null;S.mode="sandbox";
 S.dim=dim||2;S.physics="simple";S.failure="snap";S.fatigue=false;
 S.wind=0;S.gust=false;S.collision=false;S.testing=false;S.sim=null;S.ropes=[];S.paused=false;S.timeScale=1;S.selObject=null;
 S.fireSpread=true;S.fireIntensity=1;S.charges=[];S.bombRadius=3;S.bombPower=1;
 S.selected.clear();S.selMembers.clear();
}
function run(sim,seconds){
 const steps=Math.round(seconds*60);
 for(let i=0;i<steps;i++)TW.simStep(sim,1/60);
 return sim;
}
function maxRatio(sim){return Math.max(0,...sim.members.filter(m=>!m.broken).map(m=>m.ratio));}

console.log("== materials ==");
{
 const rope=TW.memberProps({mat:"rope"});
 const cable=TW.memberProps({mat:"cable"});
 const conc=TW.memberProps({mat:"concrete"});
 check("rope zero compression",rope.compression===0);
 check("rope good tension",rope.tension>10000);
 check("cable stronger tension than rope",cable.tension>rope.tension*3);
 check("concrete compression >> tension",conc.compression>conc.tension*8);
 check("rope/cable longest maxLen",rope.maxLen>=30&&cable.maxLen>=30&&TW.memberProps({mat:"wood"}).maxLen<rope.maxLen);
 const carbon=TW.memberProps({mat:"steel",steel:"carbon",section:"hollowSquare",dia:0.14});
 const qt=TW.memberProps({mat:"steel",steel:"qt",section:"hollowSquare",dia:0.14});
 const big=TW.memberProps({mat:"steel",steel:"carbon",section:"hollowSquare",dia:0.28});
 const solid=TW.memberProps({mat:"steel",steel:"carbon",section:"solidSquare",dia:0.14});
 check("Q&T steel stronger + pricier than carbon",qt.tension>carbon.tension*2&&qt.costPerM>carbon.costPerM);
 check("bigger diameter stronger",big.tension>carbon.tension*3);
 check("solid section stronger than hollow same dia",solid.tension>carbon.tension);
 const hollowRound=TW.memberProps({mat:"steel",section:"hollowRound",dia:0.14});
 check("hollow round section works",hollowRound.tension>0&&hollowRound.inertiaMul>0);
 check("buckling: long member weaker in compression",
   TW.bucklingFactor({mat:"steel"},12,carbon,true)<TW.bucklingFactor({mat:"steel"},3,carbon,true));
}

console.log("== truss bridge holds load ==");
{
 reset();TW.loadExample("bridge",true);
 S.weights.push({id:9999,x:8,y:5.2,z:0,mass:800,r:0.55});
 const sim=run(TW.makeSim(),5);
 check("example bridge: no members broken under 800kg",sim.brokenCount===0,"broken="+sim.brokenCount);
 check("example bridge: stress ratio sane",maxRatio(sim)<1,"maxRatio="+maxRatio(sim).toFixed(2));
 const midY=Math.min(...sim.nodes.map(n=>n.y));
 check("example bridge: deck didn't collapse",midY>2.5,"minY="+midY.toFixed(2));
}
console.log("== weak structure breaks ==");
{
 reset();S.collision=true; /* weight loads a wood member: full collision */
 const a=TW.addNode(0,4,0,true),b=TW.addNode(10,4,0,true),c=TW.addNode(5,4,0,false);
 TW.addMember(a.id,c.id,"wood");TW.addMember(c.id,b.id,"wood"); /* flat beam, no truss */
 S.weights.push({id:9998,x:5,y:4.9,z:0,mass:3000,r:0.55});
 const sim=run(TW.makeSim(),4);
 check("single wood beam under 3t breaks or sags badly",
   sim.brokenCount>0||Math.min(...sim.nodes.map(n=>n.y))<2.5,
   "broken="+sim.brokenCount);
}
console.log("== rope folds in compression, holds in tension ==");
{
 reset();
 const top=TW.addNode(0,6,0,true),hang=TW.addNode(0,2,0,false);
 TW.addMember(top.id,hang.id,"rope");
 S.weights.push({id:9997,x:0,y:1.2,z:0,mass:500,r:0.5});
 let sim=run(TW.makeSim(),3);
 const hn=sim.byId[hang.id];
 check("rope in tension holds weight",hn.y>0.8&&sim.brokenCount===0,"nodeY="+hn.y.toFixed(2));
 reset();
 const base=TW.addNode(0,0,0,true),topN=TW.addNode(0,4,0,false);
 TW.addMember(base.id,topN.id,"rope");
 S.weights.push({id:9996,x:0,y:4.6,z:0,mass:800,r:0.5});
 sim=run(TW.makeSim(),3);
 const tn=sim.byId[topN.id];
 check("rope in compression folds (node falls)",tn.y<2.5,"nodeY="+tn.y.toFixed(2));
}
console.log("== concrete arch-ish compression vs tension ==");
{
 reset();
 const a=TW.addNode(0,0,0,true),b=TW.addNode(0,3,0,false);
 TW.addMember(a.id,b.id,"concrete");
 S.weights.push({id:9995,x:0,y:3.6,z:0,mass:4000,r:0.5});
 const sim=run(TW.makeSim(),3);
 check("concrete column carries 4t compression",sim.brokenCount===0&&sim.byId[b.id].y>2.4,
   "y="+sim.byId[b.id].y.toFixed(2));
}
console.log("== bend vs snap ==");
{
 function overload(failure,physics){
   reset();S.failure=failure;S.physics=physics;S.collision=true;
   const a=TW.addNode(0,4,0,true),b=TW.addNode(6,4,0,true),c=TW.addNode(3,4,0,false);
   TW.addMember(a.id,c.id,"steel");TW.addMember(c.id,b.id,"steel");
   S.weights.push({id:9994,x:3,y:4.9,z:0,mass:9000,r:0.55});
   return run(TW.makeSim(),2.5);
 }
 const snap=overload("snap","simple");
 check("snap mode: overloaded steel breaks",snap.brokenCount>0,"broken="+snap.brokenCount);
 const bendSimple=overload("bend","simple");
 check("bend+simple: breaks with faked-bend ghost",
   bendSimple.members.some(m=>m.broken&&m.ghost>0));
 const bendAdv=overload("bend","advanced");
 check("bend+advanced: yields (bendDamage>0, stiffness decayed)",
   bendAdv.members.some(m=>m.bendDamage>0&&m.stiffMul<1),
   "bend="+bendAdv.members.map(m=>m.bendDamage.toFixed(2)).join(","));
}
console.log("== metal fatigue ==");
{
 reset();S.physics="advanced";S.fatigue=true;S.failure="bend";
 const a=TW.addNode(0,0,0,true),b=TW.addNode(0,10,0,false),c=TW.addNode(3,0,0,true),d=TW.addNode(0,5,0,false);
 TW.addMember(a.id,d.id,"steel",{dia:0.055});TW.addMember(d.id,b.id,"steel",{dia:0.055});
 TW.addMember(c.id,d.id,"steel",{dia:0.055});TW.addMember(c.id,b.id,"steel",{dia:0.055});
 S.wind=40;S.gust=true;
 const sim=run(TW.makeSim(),25);
 const dmg=Math.max(...sim.members.map(m=>m.fatigueDamage));
 check("gusting wind accumulates fatigue damage",dmg>0.01,"maxDamage="+dmg.toFixed(3));
 reset();S.physics="advanced";S.fatigue=false;
 const a2=TW.addNode(0,0,0,true),b2=TW.addNode(0,8,0,false),c2=TW.addNode(3,0,0,true);
 TW.addMember(a2.id,b2.id,"steel");TW.addMember(c2.id,b2.id,"steel");
 S.wind=34;S.gust=true;
 const sim2=run(TW.makeSim(),10);
 check("fatigue off = no fatigue damage",Math.max(...sim2.members.map(m=>m.fatigueDamage))===0);
}
console.log("== tower + wind ==");
{
 reset();TW.loadExample("tower",true);
 S.wind=20;S.gust=true;
 const sim=run(TW.makeSim(),10);
 const topY=Math.max(...sim.nodes.map(n=>n.y));
 check("example tower survives 20 wind gusts",topY>14,"topY="+topY.toFixed(1)+" broken="+sim.brokenCount);
}
console.log("== level: truck crossing ==");
{
 reset();
 TW.loadLevel(TW.LEVELS[0]);
 /* build a proper truss over the 12m gap using anchors at 0 and 12 */
 const bot=[],top=[];
 for(let i=0;i<=6;i++)bot.push(i===0?S.nodes.find(n=>n.x===0&&n.y===0)
   :i===6?S.nodes.find(n=>n.x===12&&n.y===0):TW.addNode(i*2,0,0,false));
 for(let i=0;i<=6;i++)top.push(TW.addNode(i*2,2.6,0,false));
 for(let i=0;i<6;i++){
   TW.addMember(bot[i].id,bot[i+1].id,"deck");
   TW.addMember(top[i].id,top[i+1].id,"wood");
   TW.addMember(bot[i].id,top[i].id,"wood");
   TW.addMember(bot[i].id,top[i+1].id,"wood");
   TW.addMember(top[i].id,bot[i+1].id,"wood");
 }
 TW.addMember(bot[6].id,top[6].id,"wood");
 const sim=run(TW.makeSim(),16);
 check("truck crosses level 1 truss",sim.vehicleDone===true,
   "vehX="+(sim.weights.find(w=>w.vehicle)||{}).x?.toFixed(1)+" broken="+sim.brokenCount);
 check("level cost computed",TW.totalCost()>0,"cost=$"+TW.totalCost());
}
console.log("== 3D physics ==");
{
 reset(3);
 const a=TW.addNode(0,0,0,true),b=TW.addNode(4,0,0,true),c=TW.addNode(4,0,4,true),d=TW.addNode(0,0,4,true);
 const t=TW.addNode(2,4,2,false);
 for(const n of[a,b,c,d])TW.addMember(n.id,t.id,"steel");
 S.weights.push({id:9993,x:2,y:4.7,z:2,mass:600,r:0.5});
 const sim=run(TW.makeSim(),4);
 check("3D pyramid holds load",sim.brokenCount===0&&sim.byId[t.id].y>3.2,
   "apexY="+sim.byId[t.id].y.toFixed(2));
}
console.log("== repeat floors linked ==");
{
 reset();
 const l=TW.addNode(-3,0,0,true),r=TW.addNode(3,0,0,true);
 const l2=TW.addNode(-3,3,0,false),r2=TW.addNode(3,3,0,false);
 TW.addMember(l.id,l2.id,"steel");TW.addMember(r.id,r2.id,"steel");
 TW.addMember(l2.id,r2.id,"steel");TW.addMember(l.id,r2.id,"steel");
 S.selected=new Set([l.id,r.id,l2.id,r2.id]);
 S.repeatCount=3;S.repeatH=3;
 TW.repeatFloors();
 const before=S.nodes.length;
 check("repeat floors stamped nodes",before>4,"nodes="+before);
 const topNode=S.nodes.reduce((m,n)=>n.y>m.y?n:m);
 check("repeat floors reach expected height",topNode.y>=11.9,"topY="+topNode.y);
 /* edit original material -> repeats follow */
 const orig=S.members.find(m=>!m.repeatOf&&m.mat==="steel");
 orig.mat="wood";TW.syncRepeats();
 check("editing original updates linked repeats",
   S.members.filter(m=>m.repeatOf===orig.id).every(m=>m.mat==="wood"));
 /* move original node -> repeats follow */
 l2.x=-3.6;TW.syncRepeats();
 check("moving original node moves repeats",
   S.nodes.filter(n=>n.repeatOf===l2.id).every(n=>Math.abs(n.x+3.6)<0.001));
}
console.log("== import/export roundtrip ==");
{
 reset();TW.loadExample("arch",true);
 const n0=S.nodes.length,m0=S.members.length,c0=TW.totalCost();
 const code=TW.exportCode();
 check("export code has TW1 prefix",code.startsWith("TW1:"));
 reset();TW.importCode(code);
 check("import restores nodes/members/cost",
   S.nodes.length===n0&&S.members.length===m0&&TW.totalCost()===c0);
 let threw=false;
 try{TW.importCode("TW1:not-valid!!!");}catch(e){threw=true;}
 check("bad code rejected",threw);
}
console.log("== collision defaults: walls + road only ==");
{
 function drop(collision){
   reset();S.collision=collision;
   const a=TW.addNode(0,2,0,true),b=TW.addNode(6,2,0,true);
   TW.addMember(a.id,b.id,"steel");
   S.weights.push({id:9992,x:3,y:5,z:0,mass:100,r:0.5});
   const sim=run(TW.makeSim(),2.5);
   return sim.weights[0].y;
 }
 check("full collision on: weight rests on steel member",drop(true)>1.8);
 check("default collision: weight falls through steel member",drop(false)<0.8);
 /* road deck still collides by default */
 reset(); /* collision=false default */
 const da=TW.addNode(0,2,0,true),db=TW.addNode(6,2,0,true);
 TW.addMember(da.id,db.id,"deck");
 S.weights.push({id:9990,x:3,y:5,z:0,mass:400,r:0.55,kind:"weight"});
 const dsim=run(TW.makeSim(),2.5);
 check("default collision: weight rests on road deck",dsim.weights[0].y>1.8,
   "y="+dsim.weights[0].y.toFixed(2));
 check("collision default is walls+road only (toggle off)",S.collision===false);
}

console.log("== editor tools ==");
{
 const pts=TW.parabolaPoints({x:0,y:0,z:0},{x:10,y:3,z:0});
 check("parabola peaks mid-span, ends at base",
   pts[5].y>2.9&&Math.abs(pts[10].y)<0.01&&Math.abs(pts[0].y)<0.01);
 const lp=TW.linePoints({x:0,y:0,z:0},{x:10,y:0,z:0});
 check("line fill segments every ~2m",lp.length===6,"pts="+lp.length);
 reset();S.symmetry=true;S.symX=5;
 const a=TW.addNode(2,0,0,true),b=TW.addNode(2,3,0,false);
 TW.createMemberWithSymmetry(a,b);
 check("symmetry mirrors member",S.members.length===2&&S.nodes.length===4,
   "members="+S.members.length+" nodes="+S.nodes.length);
 S.symmetry=false;
 check("max length enforced (wood 7m)",TW.checkLen({x:0,y:0,z:0},{x:20,y:0,z:0},"wood")===false);
 check("rope allows 20m",TW.checkLen({x:0,y:0,z:0},{x:20,y:0,z:0},"rope")===true);
 reset();TW.loadExample("tower",true);
 S.selected=new Set(S.nodes.slice(0,4).map(n=>n.id));
 const m0=S.members.length;
 TW.copySelection();TW.pasteClipboard(10,0);
 check("copy/paste duplicates selection",S.members.length>m0);
}
console.log("== advanced segment stress ==");
{
 reset();S.physics="advanced";S.failure="bend";S.collision=true;
 const a=TW.addNode(0,4,0,true),b=TW.addNode(6,4,0,true),c=TW.addNode(3,4,0,false);
 TW.addMember(a.id,c.id,"steel");TW.addMember(c.id,b.id,"steel");
 S.weights.push({id:9991,x:3,y:4.9,z:0,mass:9000,r:0.55});
 const sim=run(TW.makeSim(),2);
 check("advanced: per-segment stress tracked",
   sim.members.every(m=>Array.isArray(m.segStress)&&m.segStress.length===3));
}
console.log("== all levels load ==");
{
 for(const lv of TW.LEVELS){
   reset();TW.loadLevel(lv);
   check("level "+lv.id+" anchors+budget",S.nodes.length>=4&&lv.budget>0);
 }
}

console.log("== grab spring pulls structure ==");
{
 reset();TW.loadExample("tower",true);
 const sim=TW.makeSim();S.sim=sim;S.testing=true;
 run(sim,1);
 const top=S.nodes.reduce((m,n)=>n.y>m.y?n:m);
 const x0=sim.byId[top.id].x;
 TW.setGrab(sim,{nodeId:top.id,x:x0+7,y:sim.byId[top.id].y,z:0,force:0});
 run(sim,2);
 check("grab spring moves node toward mouse",sim.byId[top.id].x>x0+0.8,
   "dx="+(sim.byId[top.id].x-x0).toFixed(2));
 check("grab force reported",sim.grab.force>1000,"force="+Math.round(sim.grab.force));
 TW.clearGrab(sim);
 check("grab releases",sim.grab===null);
 /* member grab */
 const m=S.members[0];
 TW.setGrab(sim,{memberId:m.id,t:0.5,x:6,y:6,z:0,force:0});
 run(sim,0.5);
 check("member grab applies force",sim.grab.force>0);
 TW.clearGrab(sim);S.testing=false;S.sim=null;
}
console.log("== stacked cars rest on deck ==");
{
 reset();
 const a=TW.addNode(0,3,0,true),b=TW.addNode(12,3,0,true),c=TW.addNode(6,3,0,false);
 const d=TW.addNode(6,0,0,true);
 TW.addMember(a.id,c.id,"deck");TW.addMember(c.id,b.id,"deck");
 TW.addMember(c.id,d.id,"steel");
 S.weights.push({id:9101,x:6,y:4.6,z:0,mass:900,r:0.85,kind:"car"});
 S.weights.push({id:9102,x:6,y:6.6,z:0,mass:900,r:0.85,kind:"car"});
 S.weights.push({id:9103,x:6,y:8.6,z:0,mass:900,r:0.85,kind:"car"});
 const sim=run(TW.makeSim(),5);
 const ys=sim.weights.map(w=>w.y).sort((x,y)=>x-y);
 check("three cars stack without falling through deck",
   ys[0]>2.6&&ys[1]>ys[0]+0.9&&ys[2]>ys[1]+0.9,
   "ys="+ys.map(y=>y.toFixed(2)).join(","));
 check("stacked cars settle (low speed)",
   sim.weights.every(w=>Math.abs(w.vy)<1.2),
   "vy="+sim.weights.map(w=>w.vy.toFixed(2)).join(","));
}
console.log("== rope-hung car under bridge, pause-attach-resume ==");
{
 reset();TW.loadExample("bridge",true); /* deck at y=4 */
 TW.startTest();
 S.paused=true; /* paused: attach while time frozen */
 const car=TW.spawnObject("car",8,1.6,0,900);
 const deckNode=S.nodes.filter(n=>Math.abs(n.y-4)<0.01)
   .reduce((m,n)=>Math.abs(n.x-8)<Math.abs(m.x-8)?n:m);
 const rope=TW.attachRopeToNode(S.sim,car.id,deckNode.id);
 check("rope attached while paused",!!rope&&S.sim.ropes.length===1);
 check("paused: car has not moved yet",
   Math.abs(S.sim.weights.find(w=>w.id===car.id).y-1.6)<0.01);
 S.paused=false; /* resume */
 run(S.sim,5);
 const sc=S.sim.weights.find(w=>w.id===car.id);
 const dn=S.sim.byId[deckNode.id];
 check("car hangs below deck on rope (not on ground)",
   sc.y>0.95&&sc.y<dn.y-0.8,"carY="+sc.y.toFixed(2)+" deckY="+dn.y.toFixed(2));
 check("rope stays taut-ish at rest length",
   Math.hypot(sc.x-dn.x,sc.y-dn.y)<rope.rest+0.45,
   "dist="+Math.hypot(sc.x-dn.x,sc.y-dn.y).toFixed(2)+" rest="+rope.rest.toFixed(2));
 TW.stopTest();
}
console.log("== raising car weight live increases load ==");
{
 reset();TW.loadExample("bridge",true);
 TW.startTest();
 const car=TW.spawnObject("car",8,5.4,0,300);
 run(S.sim,4);
 const deckMid=()=>Math.min(...S.sim.nodes.filter(n=>Math.abs(n.x-8)<2.1).map(n=>n.y));
 const yLight=deckMid(),rLight=maxRatio(S.sim);
 TW.setObjectMass(car.id,6000); /* slowly-increased weight, live */
 check("live mass change applies to sim object",
   S.sim.weights.find(w=>w.id===car.id).mass===6000);
 run(S.sim,4);
 const yHeavy=deckMid(),rHeavy=maxRatio(S.sim);
 check("heavier car deflects/stresses bridge more",
   yHeavy<yLight-0.02||rHeavy>rLight+0.05||S.sim.brokenCount>0,
   "y "+yLight.toFixed(3)+"->"+yHeavy.toFixed(3)+" ratio "+rLight.toFixed(2)+"->"+rHeavy.toFixed(2));
 TW.stopTest();
}
console.log("== no test lockout: live spawn/delete/add ==");
{
 reset();TW.loadExample("bridge",true);
 TW.startTest();
 const w0=S.sim.weights.length;
 TW.spawnObject("car",4,7,0,900);
 TW.spawnObject("weight",12,7,0,500);
 check("spawn car+weight during test",S.sim.weights.length===w0+2);
 const m0=S.sim.members.filter(m=>!m.broken).length;
 const victim=S.members.find(m=>m.mat==="wood");
 const sm=S.sim.members.find(m=>m.id===victim.id);sm.broken=true;S.sim.brokenCount++;
 check("member can break/delete live during test",
   S.sim.members.filter(m=>!m.broken).length===m0-1);
 const n1=TW.liveAddNode({x:8,y:10,z:0}),n2=TW.liveAddNode({x:8,y:7.2,z:0});
 const added=TW.liveAddMember(n1.id,n2.id,"steel");
 check("member added live enters sim",
   !!added&&S.sim.members.some(m=>m.id===added.id&&!m.broken));
 run(S.sim,2);
 check("sim keeps running after live edits",S.sim.t>1.5);
 TW.stopTest();
}


console.log("== v1.2 broken members never disappear ==");
{
 for(const[failure,physics]of[["snap","simple"],["snap","advanced"],["bend","simple"],["bend","advanced"]]){
   reset();S.failure=failure;S.physics=physics;S.collision=true;
   const a=TW.addNode(0,4,0,true),b=TW.addNode(6,4,0,true),c=TW.addNode(3,4,0,false);
   TW.addMember(a.id,c.id,"steel");TW.addMember(c.id,b.id,"steel");
   S.weights.push({id:9200,x:3,y:4.9,z:0,mass:failure==="bend"&&physics==="advanced"?90000:20000,r:0.55});
   const sim=run(TW.makeSim(),failure==="bend"&&physics==="advanced"?10:4);
   const broken=sim.members.filter(m=>m.broken);
   check(`broken persist ${failure}/${physics}: debris fragments exist`,
     broken.length>0&&broken.every(m=>sim.debris.filter(d=>d.memberId===m.id).length===2),
     "broken="+broken.length+" debris="+sim.debris.length);
   check(`broken persist ${failure}/${physics}: fragments finite + above terrain`,
     sim.debris.every(d=>isFinite(d.x)&&isFinite(d.y)&&d.y>=-0.01));
 }
 /* wood snap debris rests / hangs, does not vanish over time */
 reset();S.collision=true;
 const a=TW.addNode(0,4,0,true),b=TW.addNode(10,4,0,true),c=TW.addNode(5,4,0,false);
 TW.addMember(a.id,c.id,"wood");TW.addMember(c.id,b.id,"wood");
 S.weights.push({id:9201,x:5,y:4.9,z:0,mass:6000,r:0.55});
 const sim=run(TW.makeSim(),6);
 check("wood debris still present after 6s",sim.debris.length>=2,"debris="+sim.debris.length);
}
console.log("== v1.2 grid default + toggle ==");
{
 check("grid default finer than 1m (0.5m)",S.gridSize===0.5,"gridSize="+S.gridSize);
 const before=S.grid;S.grid=!S.grid;
 check("grid toggle state flips",S.grid===!before);S.grid=before;
}
console.log("== v1.2 log flex ==");
{
 reset();
 const m={mat:"steel",props:TW.memberProps({mat:"steel"}),rest:4,plastic:0,stiffMul:1};
 const f1=TW.memberForce(m,4.04),f2=TW.memberForce(m,4.4),f3=TW.memberForce(m,8);
 check("log force: grows with stretch",f1>0&&f2>f1&&f3>f2,
   [f1,f2,f3].map(f=>Math.round(f/1000)+"kN").join(" < "));
 check("log force: sublinear (doesn't rip open)",
   f3< f2*4 && f2< f1*12,"f2/f1="+(f2/f1).toFixed(1)+" f3/f2="+(f3/f2).toFixed(1));
 const eaSmall=TW.memberTangentEA(m,4.004,false),eaBig=TW.memberTangentEA(m,4.4,false);
 check("tangent stiffness drops as it stretches (log give)",eaBig<eaSmall);
 /* visible deflection under load, still holds */
 reset();TW.loadExample("bridge",true);
 const sim0=run(TW.makeSim(),3);
 const mid0=S.nodes.find(n=>n.x===8&&n.y===4);const deckY0=sim0.byId[mid0.id].y;
 reset();TW.loadExample("bridge",true);
 S.weights.push({id:9202,x:8,y:5.2,z:0,mass:2500,r:0.55});
 const sim1=run(TW.makeSim(),4);
 const mid1=S.nodes.find(n=>n.x===8&&n.y===4);const deckY1=sim1.byId[mid1.id].y;
 check("bridge flexes measurably under load but holds",
   deckY1<deckY0-0.01&&sim1.brokenCount===0,
   "deck "+deckY0.toFixed(3)+" -> "+deckY1.toFixed(3));
 /* heavy load stability: no NaN / node explosion */
 reset();TW.loadExample("bridge",true);
 S.weights.push({id:9203,x:8,y:5.4,z:0,mass:20000,r:0.85,kind:"car"});
 const sim2=run(TW.makeSim(),5);
 check("heavy load: nodes stay finite, no explosion",
   sim2.nodes.every(n=>isFinite(n.x)&&isFinite(n.y)&&Math.abs(n.x)<80&&n.y>-20&&n.y<80));
}
console.log("== v1.2 select click + box ==");
{
 reset();TW.loadExample("bridge",true);
 S.cam.x=8;S.cam.y=5.2;S.cam.scale=34;
 const node=S.nodes.find(n=>n.x===8&&n.y===7.2);
 const p=TW.project(node);
 const hit=TW.selectAt(p.x,p.y,false);
 check("click-select node",hit.type==="node"&&S.selected.has(node.id));
 const a=S.nodes[0],b=S.nodes[1];
 const pa=TW.project(a),pb=TW.project(b);
 const hitM=TW.selectAt((pa.x+pb.x)/2,(pa.y+pb.y)/2,false);
 check("click-select member (or its node)",hitM.type==="member"||hitM.type==="node");
 const r=TW.boxSelect(0,0,2000,2000,false);
 check("box-select grabs nodes+members",r.nodes===S.nodes.length&&r.members>0,
   "nodes="+r.nodes+" members="+r.members);
 const r2=TW.boxSelect(0,0,5,5,false);
 check("box-select empty corner clears",r2.nodes===0&&S.selected.size===0);
 /* select during test does not pan: selection works on sim positions */
 TW.startTest();run(S.sim,0.5);
 const tn=S.nodes.find(n=>n.x===8&&n.y===7.2);
 const tp=TW.project(S.sim.byId[tn.id]);
 const camBefore={...S.cam};
 const hitT=TW.selectAt(tp.x,tp.y,false);
 check("click-select works during test, camera unmoved",
   hitT.type==="node"&&S.cam.x===camBefore.x&&S.cam.y===camBefore.y);
 const rb=TW.boxSelect(0,0,2000,2000,false);
 check("box-select works during test",rb.nodes===S.nodes.length);
 TW.stopTest();
 /* 3D select */
 reset(3);TW.loadExample("tower",true);
 S.cam.tx=0;S.cam.ty=8;S.cam.dist=36;
 const n3=S.nodes[S.nodes.length-1];
 const p3=TW.project(n3);
 const hit3=TW.selectAt(p3.x,p3.y,false);
 check("click-select works in 3D",hit3.type==="node"||hit3.type==="member");
}
console.log("== v1.2 anchor remove / restore ==");
{
 reset();TW.loadExample("bridge",true);
 const anchored=S.nodes.filter(n=>n.pinned);
 check("example has anchors",anchored.length===2);
 TW.toggleAnchorNodes([anchored[0].id]);
 check("anchor -> normal node",anchored[0].pinned===false);
 TW.toggleAnchorNodes([anchored[0].id]);
 check("normal -> anchor again",anchored[0].pinned===true);
 /* multi + live during test */
 TW.startTest();
 S.selected=new Set(anchored.map(n=>n.id));
 TW.toggleAnchorNodes([...S.selected],false);
 check("unanchor many live: build+sim agree",
   anchored.every(n=>!n.pinned&&!S.sim.byId[n.id].pinned&&S.sim.byId[n.id].invMass>0));
 run(S.sim,1.5);
 check("sim survives unanchoring live",S.sim.nodes.every(n=>isFinite(n.y)));
 TW.toggleAnchorNodes([...S.selected],true);
 check("re-anchor many live",anchored.every(n=>n.pinned&&S.sim.byId[n.id].pinned&&S.sim.byId[n.id].invMass===0));
 TW.stopTest();
}


console.log("== v1.3 realistic material flexing ==");
{
 const A={x:0,y:4,z:0},B={x:4,y:4,z:0};
 const flex=(mat,extra,a,b)=>TW.memberFlex(Object.assign({id:7,mat,rest:4,ratio:0.6,force:10000},extra||{}),a||A,b||B);
 const wood=flex("wood"),steel=flex("steel"),conc=flex("concrete"),deck=flex("deck");
 check("wood flexes more than steel (same length/load)",wood.amount>steel.amount*1.8,
   "wood="+wood.amount.toFixed(3)+" steel="+steel.amount.toFixed(3));
 check("steel flexes more than concrete",steel.amount>conc.amount*1.8,
   "steel="+steel.amount.toFixed(3)+" concrete="+conc.amount.toFixed(3));
 check("deck flexes moderate-low (between steel and wood)",
   deck.amount>steel.amount&&deck.amount<wood.amount,"deck="+deck.amount.toFixed(3));
 /* Cayden correction: flex is NOT advanced-only — simple/default flexes too */
 S.physics="simple";
 const simpleWood=flex("wood"),simpleSteel=flex("steel"),simpleConc=flex("concrete");
 check("simple physics (default): wood flexes visibly, steel less, concrete near-none",
   simpleWood.amount>0.03&&simpleSteel.amount>0&&simpleSteel.amount<simpleWood.amount&&
   simpleConc.amount<simpleSteel.amount&&simpleConc.amount<0.02,
   "wood="+simpleWood.amount.toFixed(3)+" steel="+simpleSteel.amount.toFixed(3)+
   " concrete="+simpleConc.amount.toFixed(3));
 const advWood=flex("wood",{physics:"advanced"});
 check("advanced physics flexes somewhat more than simple (not gated)",
   advWood.amount>simpleWood.amount&&advWood.amount<simpleWood.amount*1.8);
 const simpleRope=TW.memberFlex({id:5,mat:"rope",rest:4.4,ratio:0,force:0,physics:"simple"},A,B);
 check("simple physics: rope still sags",simpleRope.sag>0.1);
 /* Cayden: a structurally sound beam must NOT bend a lot — nonlinear in stress */
 for(const mat of["wood","steel","deck"]){
   const lo=TW.memberFlex({id:7,mat,rest:4,ratio:0.15,force:0,physics:"simple"},A,B);
   const hi=TW.memberFlex({id:7,mat,rest:4,ratio:0.9,force:0,physics:"simple"},A,B);
   const limit=mat==="wood"?0.01:0.005;
   check(mat+": low-stress beam nearly straight, flex grows near limit",
     lo.amount<limit*4&&lo.amount<hi.amount*0.25&&hi.amount>lo.amount*3,
     "ratio.15="+lo.amount.toFixed(4)+" ratio.9="+hi.amount.toFixed(3));
 }
 const short=flex("wood",{rest:2},A,{x:2,y:4,z:0});
 const long=flex("wood",{rest:6},A,{x:6,y:4,z:0});
 check("longer member flexes more",long.amount>short.amount*1.8,
   "2m="+short.amount.toFixed(3)+" 6m="+long.amount.toFixed(3));
 const thin=flex("steel",{dia:0.14}),thick=flex("steel",{dia:0.28});
 check("thicker steel flexes less (section inertia)",thick.amount<thin.amount*0.6,
   "dia.14="+thin.amount.toFixed(3)+" dia.28="+thick.amount.toFixed(3));
 const solid=flex("steel",{dia:0.14,section:"solidSquare"});
 const hollow=flex("steel",{dia:0.14,section:"hollowSquare"});
 check("solid section flexes less than hollow (inertia)",solid.amount<hollow.amount);
 /* compression bow: vertical column bows sideways, more when stressed */
 const colA={x:0,y:0,z:0},colB={x:0,y:5,z:0};
 const bowLo=TW.memberFlex({id:3,mat:"wood",rest:5,ratio:0.15,force:-4000},colA,colB);
 const bowHi=TW.memberFlex({id:3,mat:"wood",rest:5,ratio:0.85,force:-24000},colA,colB);
 check("compression member bows sideways",bowHi.bow>0.02&&Math.abs(bowHi.x)>0.02,
   "bow="+bowHi.bow.toFixed(3));
 check("bow grows with compressive stress",bowHi.bow>bowLo.bow*1.8);
 const tens=TW.memberFlex({id:3,mat:"wood",rest:5,ratio:0.85,force:24000},colA,colB);
 check("tension member does not bow",tens.bow===0);
 /* rope/cable sag */
 const ropeSlack=TW.memberFlex({id:5,mat:"rope",rest:4.4,ratio:0,force:0},A,B);
 const ropeTaut=TW.memberFlex({id:5,mat:"rope",rest:4,ratio:0.6,force:9000},A,B);
 check("rope sags when slack",ropeSlack.sag>0.15,"sag="+ropeSlack.sag.toFixed(3));
 check("rope sag decreases under tension",ropeTaut.sag<ropeSlack.sag*0.35,
   "slack="+ropeSlack.sag.toFixed(3)+" taut="+ropeTaut.sag.toFixed(3));
 const cableSlack=TW.memberFlex({id:5,mat:"cable",rest:4.4,ratio:0,force:0},A,B);
 check("cable sags less than rope",cableSlack.sag<ropeSlack.sag);
 /* caps / finiteness under absurd load */
 for(const mat of["wood","steel","concrete","deck","rope","cable"]){
   const tensionOnly=(mat==="rope"||mat==="cable");
   const f=TW.memberFlex({id:9,mat,rest:tensionOnly?60:30,
     ratio:tensionOnly?0:100,force:tensionOnly?0:-1e9,bendDamage:1},
     {x:0,y:0,z:0},{x:30,y:0,z:0});
   check(mat+" flex capped + finite at extreme load",
     isFinite(f.amount)&&f.amount<=f.cap+1e-9&&f.amount<=0.65,
     "amount="+f.amount.toFixed(3)+" cap="+f.cap.toFixed(3));
 }
 /* curve endpoints exact, midpoint deflected */
 const mid=TW.memberCurvePoint(A,B,wood,0.5);
 const end0=TW.memberCurvePoint(A,B,wood,0),end1=TW.memberCurvePoint(A,B,wood,1);
 check("flex curve: endpoints exact, midpoint sagged",
   end0.x===A.x&&end0.y===A.y&&end1.x===B.x&&end1.y===B.y&&mid.y<B.y-0.03,
   "midY="+mid.y.toFixed(3));
 /* live sim: flexVec smooths in, wood deck members visibly deflect, springs back */
 reset();TW.loadExample("bridge",true);
 S.weights.push({id:9300,x:8,y:5.2,z:0,mass:2500,r:0.55});
 const sim=run(TW.makeSim(),4);
 const flexed=sim.members.filter(m=>!m.broken);
 check("sim members carry smoothed flex (finite, some visible)",
   flexed.every(m=>isFinite(m.flexAmount)&&m.flexAmount<=0.65)&&
   Math.max(...flexed.map(m=>m.flexAmount))>0.01,
   "maxFlex="+Math.max(...flexed.map(m=>m.flexAmount)).toFixed(3));
 check("flexing does not change failure behaviour (bridge still holds)",
   sim.brokenCount===0);
}

console.log("== v1.4 fire / heat destruction ==");
{
 function beam(mat,load){
   reset();S.collision=true;
   const a=TW.addNode(0,4,0,true),b=TW.addNode(8,4,0,true),c=TW.addNode(4,4,0,false);
   const m1=TW.addMember(a.id,c.id,mat),m2=TW.addMember(c.id,b.id,mat);
   if(load)S.weights.push({id:9400,x:4,y:4.9,z:0,mass:load,r:0.55});
   return{m1,m2,c};
 }
 /* ignited wood loses capacity, thins/burns, crumbles unloaded, debris stays */
 {
   const{m1}=beam("wood",0);
   const sim=TW.makeSim();
   const sm=sim.members.find(m=>m.id===m1.id);
   check("ignite wood starts burning",TW.igniteMember(sim,m1.id)&&sm.burning===true);
   run(sim,8);
   const capMid=TW.heatCapMul(sm);
   check("burning wood loses capacity over time",capMid<0.75&&sm.burn>0.15,
     "burn="+sm.burn.toFixed(2)+" capMul="+capMid.toFixed(2));
   run(sim,40);
   check("wood burns out and crumbles unloaded (debris stays)",
     sm.broken===true&&sim.debris.some(d=>d.memberId===m1.id&&d.char>0.5),
     "broken="+sim.brokenCount+" debris="+sim.debris.length);
 }
 /* fire spreads wood -> connected wood */
 {
   reset();
   const a=TW.addNode(0,4,0,true),b=TW.addNode(4,4,0,false),c=TW.addNode(8,4,0,true);
   const m1=TW.addMember(a.id,b.id,"wood"),m2=TW.addMember(b.id,c.id,"wood");
   const sim=TW.makeSim();TW.igniteMember(sim,m1.id);
   run(sim,25);
   const s2=sim.members.find(m=>m.id===m2.id);
   check("fire spreads to connected wood member",
     s2.burning||s2.burn>0.05||s2.broken,"neighbor burn="+s2.burn.toFixed(2)+" temp="+s2.temp.toFixed(2));
   /* spread off = no spread */
   reset();S.fireSpread=false;
   const a2=TW.addNode(0,4,0,true),b2=TW.addNode(4,4,0,false),c2=TW.addNode(8,4,0,true);
   const n1=TW.addMember(a2.id,b2.id,"wood"),n2=TW.addMember(b2.id,c2.id,"wood");
   const sim2=TW.makeSim();TW.igniteMember(sim2,n1.id);run(sim2,12);
   const t2=sim2.members.find(m=>m.id===n2.id);
   check("fire spread OFF: neighbour stays cold",t2.temp<0.05&&!t2.burning,
     "temp="+t2.temp.toFixed(3));
 }
 /* steel heats, weakens, does not ignite/burn away, cools + recovers */
 {
   const{m1}=beam("steel",0);
   const sim=TW.makeSim();const sm=sim.members.find(m=>m.id===m1.id);
   TW.igniteMember(sim,m1.id);
   check("steel does not ignite",sm.burning===false);
   TW.setTorch(sim,{x:2,y:4,z:0});
   run(sim,3);
   const hotCap=TW.heatCapMul(sm);
   check("torched steel heats and weakens a lot",sm.temp>0.7&&hotCap<0.62,
     "temp="+sm.temp.toFixed(2)+" capMul="+hotCap.toFixed(2));
   check("steel does not burn away (burn=0, intact)",sm.burn===0&&!sm.broken);
   TW.setTorch(sim,null);TW.douseAll(sim);run(sim,25);
   check("steel cools and recovers most strength",
     sm.temp<0.15&&TW.heatCapMul(sm)>0.88,
     "temp="+sm.temp.toFixed(2)+" capMul="+TW.heatCapMul(sm).toFixed(2));
 }
 /* blowtorch heats faster than ambient fire + can cut steel */
 {
   const{m1}=beam("steel",0);
   const sim=TW.makeSim();const sm=sim.members.find(m=>m.id===m1.id);
   /* ambient: neighbouring wood fire only */
   const a=TW.addNode(0,6,0,true),b=TW.addNode(8,6,0,true);
   const simA=TW.makeSim();
   TW.setTorch(sim,{x:2,y:4,z:0});run(sim,2);
   check("blowtorch heats steel fast",sm.temp>0.6,"temp="+sm.temp.toFixed(2));
   run(sim,10);
   check("blowtorch held long enough cuts steel",sm.broken===true,
     "temp="+sm.temp.toFixed(2)+" cut="+(sm.cutDamage||0).toFixed(2));
 }
 /* concrete much slower than wood; rope faster than wood */
 {
   const{m1,c:cc}=beam("concrete",0);cc.pinned=true;
   const sim=TW.makeSim();const sm=sim.members.find(m=>m.id===m1.id);
   TW.setTorch(sim,{x:2,y:4,z:0});run(sim,8);
   check("concrete heat damage is slow (no burn, mostly strong)",
     sm.burn===0&&!sm.burning&&TW.heatCapMul(sm)>0.55,
     "heatDamage="+sm.heatDamage.toFixed(3)+" capMul="+TW.heatCapMul(sm).toFixed(2));
   function burnAfter(mat,secs){
     reset();
     const a=TW.addNode(0,4,0,true),b=TW.addNode(6,4,0,true);
     const m=TW.addMember(a.id,b.id,mat);
     const s2=TW.makeSim();TW.igniteMember(s2,m.id);run(s2,secs);
     return s2.members.find(x=>x.id===m.id).burn;
   }
   const ropeBurn=burnAfter("rope",4),woodBurn=burnAfter("wood",4),deckBurn=burnAfter("deck",4);
   check("rope burns faster than wood, deck slower than wood",
     ropeBurn>woodBurn*1.8&&deckBurn<woodBurn,
     "rope="+ropeBurn.toFixed(2)+" wood="+woodBurn.toFixed(2)+" deck="+deckBurn.toFixed(2));
 }
 /* douse stops burning + damage growth */
 {
   const{m1}=beam("wood",0);
   const sim=TW.makeSim();const sm=sim.members.find(m=>m.id===m1.id);
   TW.igniteMember(sim,m1.id);run(sim,5);
   const burnAtDouse=sm.burn;
   TW.douseAll(sim);run(sim,8);
   check("douse stops burning and burn damage growth",
     !sm.burning&&sm.burn<=burnAtDouse+0.01&&sm.temp<0.2,
     "burn "+burnAtDouse.toFixed(2)+" -> "+sm.burn.toFixed(2));
   /* water spray tool state also douses */
   TW.igniteMember(sim,m1.id);run(sim,2);
   TW.setWater(sim,{x:2,y:4,z:0});run(sim,2);TW.setWater(sim,null);
   check("water spray douses burning member",!sm.burning&&sm.wet>0);
 }
 /* loaded burning wood fails sooner than loaded unburned wood */
 {
   function timeToBreak(ignite){
     const{m1,m2}=beam("wood",1400);
     const sim=TW.makeSim();
     if(ignite){TW.igniteMember(sim,m1.id);TW.igniteMember(sim,m2.id);}
     for(let t=0;t<40;t+=1/60){TW.simStep(sim,1/60);if(sim.brokenCount>0)return t;}
     return 999;
   }
   const tBurn=timeToBreak(true),tCold=timeToBreak(false);
   check("loaded burning wood fails sooner than unburned",
     tBurn<tCold&&tBurn<35,"burning="+tBurn.toFixed(1)+"s cold="+(tCold>900?"never":tCold.toFixed(1)+"s"));
 }
 /* caps / finiteness / particle cap */
 {
   reset();TW.loadExample("bridge",true);
   const sim=TW.makeSim();
   sim.members.forEach(m=>TW.igniteMember(sim,m));
   TW.setTorch(sim,{x:8,y:5,z:0});
   run(sim,4);
   const particlesMid=sim.particles.length;
   run(sim,16);
   check("temps/burn bounded + finite under full blaze",
     sim.members.every(m=>isFinite(m.temp)&&m.temp<=1.55&&m.burn>=0&&m.burn<=1&&
       isFinite(TW.heatCapMul(m))&&TW.heatCapMul(m)>=0.02));
   check("particle pool capped",sim.particles.length<=TW.PARTICLE_CAP,
     "particles="+sim.particles.length+" cap="+TW.PARTICLE_CAP);
   check("fire particles actually spawn",particlesMid>10,"mid-blaze particles="+particlesMid);
   check("nodes stay finite during blaze collapse",
     sim.nodes.every(n=>isFinite(n.x)&&isFinite(n.y)&&Math.abs(n.x)<120&&n.y>-30));
 }
 /* heat glow ramp */
 check("steel glow: hotter = brighter/yellower",
   TW.heatGlowColor(0.4)!==TW.heatGlowColor(0.9)&&TW.heatGlowColor(1.3).includes("255"));
}

console.log("== v1.5 bombs / demolition ==");
{
 /* blast breaks weak wood in radius, spares distant, ignites nearby wood */
 reset();
 const a=TW.addNode(0,4,0,true),b=TW.addNode(4,4,0,true),c=TW.addNode(20,4,0,true),d=TW.addNode(24,4,0,true);
 const near=TW.addMember(a.id,b.id,"wood"),far=TW.addMember(c.id,d.id,"wood");
 const sim=TW.makeSim();
 const charge=TW.placeCharge(sim,2,4,0,3,1);
 const stats=TW.detonate(sim,charge);
 const sNear=sim.members.find(m=>m.id===near.id),sFar=sim.members.find(m=>m.id===far.id);
 check("blast breaks wood member in radius",sNear.broken===true&&stats.destroyed>=1);
 check("blast spares distant member",sFar.broken===false&&!sFar.burning);
 check("blast stats report % destroyed",stats.destroyedPct>0&&stats.total===2);
 /* small charge: steel resists, wood doesn't */
 reset();
 const a2=TW.addNode(0,4,0,true),b2=TW.addNode(4,4,0,true),c2=TW.addNode(0,7,0,true),d2=TW.addNode(4,7,0,true);
 const wm=TW.addMember(a2.id,b2.id,"wood"),sm2=TW.addMember(c2.id,d2.id,"steel");
 const sim2=TW.makeSim();
 TW.detonate(sim2,TW.placeCharge(sim2,2,5.5,0,3,0.35));
 check("small charge breaks wood, steel resists",
   sim2.members.find(m=>m.id===wm.id).broken===true&&
   sim2.members.find(m=>m.id===sm2.id).broken===false);
 /* impulse moves weights/nodes */
 reset();
 const a3=TW.addNode(0,4,0,true),b3=TW.addNode(8,4,0,true);
 TW.addMember(a3.id,b3.id,"deck");
 S.weights.push({id:9500,x:4,y:5,z:0,mass:500,r:0.55});
 const sim3=TW.makeSim();
 TW.detonate(sim3,TW.placeCharge(sim3,4,3,0,4,1.2));
 const w=sim3.weights[0];
 check("blast impulse launches weight",Math.hypot(w.vx,w.vy)>1,
   "v="+Math.hypot(w.vx,w.vy).toFixed(1));
 /* ignites wood near blast that survives */
 reset();
 const a4=TW.addNode(0,4,0,true),b4=TW.addNode(8,4,0,true);
 const wm4=TW.addMember(a4.id,b4.id,"wood");
 const sim4=TW.makeSim();
 TW.detonate(sim4,TW.placeCharge(sim4,4,6.5,0,3,0.5));
 const s4=sim4.members.find(m=>m.id===wm4.id);
 check("blast ignites nearby surviving wood",s4.burning===true||s4.broken===true,
   "burning="+s4.burning+" broken="+s4.broken);
 /* redundant tower survives base blast; verdict + base % reported */
 function tower(width,cols){
   reset();
   const floors=6,h=18,L=[],R=[],C=[];
   for(let i=0;i<=floors;i++){const y=i*h/floors;
     L.push(TW.addNode(-width,y,0,i===0));R.push(TW.addNode(width,y,0,i===0));
     if(cols>2)C.push(TW.addNode(0,y,0,i===0));}
   for(let i=0;i<floors;i++){
     TW.addMember(L[i].id,L[i+1].id,"steel");TW.addMember(R[i].id,R[i+1].id,"steel");
     TW.addMember(L[i].id,R[i].id,"steel");
     TW.addMember(L[i].id,R[i+1].id,"steel");TW.addMember(R[i].id,L[i+1].id,"steel");
     if(cols>2){TW.addMember(C[i].id,C[i+1].id,"steel");
       TW.addMember(L[i].id,C[i].id,"steel");TW.addMember(C[i].id,R[i].id,"steel");
       TW.addMember(L[i].id,C[i+1].id,"steel");TW.addMember(C[i].id,R[i+1].id,"steel");}
   }
   return TW.makeSim();
 }
 const simR=tower(5,3);
 TW.detonate(simR,TW.placeCharge(simR,0,1,0,4.6,1.0));
 run(simR,10);
 const verdict=TW.standingVerdict(simR);
 check("redundant tower still standing after base blast",verdict.standing===true,
   verdict.text+" topY="+verdict.topY.toFixed(1));
 check("verdict reports base destruction %",verdict.basePct>0&&verdict.text.includes("base"),
   verdict.text);
 /* sequential detonate-all */
 const simS=tower(5,3);
 TW.placeCharge(simS,-5,1,0,3,0.8);TW.placeCharge(simS,5,1,0,3,0.8);
 const n=TW.detonateAll(simS);
 check("detonate-all queues sequential blasts",n===2&&simS.pendingBlasts.length===1);
 run(simS,3);
 check("sequential blasts all fire",simS.pendingBlasts.length===0&&simS.charges.length===0);
}
console.log("== v1.5 harder levels campaign ==");
{
 check("campaign has 15 levels, difficulty ramp present",
   TW.LEVELS.length===15&&TW.LEVELS.every(l=>l.diff>=1&&l.diff<=5)&&
   TW.LEVELS[0].diff===1&&TW.LEVELS.filter(l=>l.diff===5).length>=4);
 check("existing level ids preserved for progress",
   ["b1","b2","b3","t1","t2","t3"].every(id=>TW.LEVELS.some(l=>l.id===id)));
 check("all levels load with sane config",TW.LEVELS.every(l=>{
   reset();TW.loadLevel(l);
   return S.nodes.length>=4&&S.nodes.every(n=>n.pinned)&&
     (l.kind==="bridge"?l.gap>0&&l.vehicle>0:l.height>0&&l.time>0)&&l.budget>0;
 }));
 /* material restrictions */
 reset();TW.loadLevel(TW.LEVELS.find(l=>l.id==="b5"));
 check("wood-only level bans steel, allows wood",
   TW.canUseMaterial("steel")===false&&TW.canUseMaterial("wood")===true);
 reset();S.level=null;
 check("sandbox allows all materials",TW.canUseMaterial("steel")===true);
 /* reference solutions: scripted truss/tower must pass within budget */
 function refBridge(lv,mat,diag,hDiv){
   reset();TW.loadLevel(lv);
   const n=Math.max(4,Math.round(lv.gap/3)),h=Math.max(2.6,lv.gap/(hDiv||7));
   const bot=[],top=[];
   for(let i=0;i<=n;i++){const x=i*lv.gap/n;
     bot.push(S.nodes.find(o=>o.x===x&&o.y===0)||TW.addNode(x,0,0,i===0||i===n));}
   for(let i=0;i<=n;i++)top.push(TW.addNode(i*lv.gap/n,h,0,false));
   for(let i=0;i<n;i++){
     TW.addMember(bot[i].id,bot[i+1].id,"deck");
     TW.addMember(top[i].id,top[i+1].id,mat);
     TW.addMember(bot[i].id,top[i].id,diag);
     TW.addMember(bot[i].id,top[i+1].id,diag);
     TW.addMember(top[i].id,bot[i+1].id,diag);
   }
   TW.addMember(bot[n].id,top[n].id,diag);
   const cost=TW.totalCost();
   const sim=run(TW.makeSim(),32);
   return{cost,sim};
 }
 function refTower(lv,width){
   reset();TW.loadLevel(lv);
   if(lv.fatigue){S.physics="advanced";S.fatigue=true;}
   const floors=Math.ceil(lv.height/3),L=[],R=[],C=[];
   for(let i=0;i<=floors;i++){const y=i*lv.height/floors;
     L.push(TW.addNode(-width,y,0,i===0));R.push(TW.addNode(width,y,0,i===0));C.push(TW.addNode(0,y,0,i===0));}
   for(let i=0;i<floors;i++){
     TW.addMember(L[i].id,L[i+1].id,"steel");TW.addMember(R[i].id,R[i+1].id,"steel");TW.addMember(C[i].id,C[i+1].id,"steel");
     TW.addMember(L[i].id,C[i].id,"steel");TW.addMember(C[i].id,R[i].id,"steel");
     TW.addMember(L[i].id,C[i+1].id,"steel");TW.addMember(C[i].id,L[i+1].id,"steel");
     TW.addMember(C[i].id,R[i+1].id,"steel");TW.addMember(R[i].id,C[i+1].id,"steel");
   }
   TW.addMember(L[floors].id,C[floors].id,"steel");TW.addMember(C[floors].id,R[floors].id,"steel");
   const cost=TW.totalCost();
   const sim=run(TW.makeSim(),lv.time+1);
   return{cost,sim,topY:Math.max(...sim.nodes.map(n=>n.y))};
 }
 const byId=id=>TW.LEVELS.find(l=>l.id===id);
 let r=refBridge(byId("b5"),"wood","wood");
 check("reference: Wood Only passes in budget",r.sim.vehicleDone&&!r.sim.failed&&r.cost<=byId("b5").budget,
   "cost="+r.cost+" budget="+byId("b5").budget);
 r=refBridge(byId("b7"),"concrete","wood",5);
 check("reference: No Steel passes in budget",r.sim.vehicleDone&&!r.sim.failed&&r.cost<=byId("b7").budget,
   "cost="+r.cost+" budget="+byId("b7").budget);
 r=refBridge(byId("b4"),"steel","wood");
 check("reference: Twin Trucks (2 vehicles) passes in budget",
   r.sim.vehicleDone&&!r.sim.failed&&r.cost<=byId("b4").budget,
   "cost="+r.cost+" vehicles="+r.sim.weights.filter(w=>w.vehicle).length);
 let t=refTower(byId("t4"),5);
 check("reference: Demolition Day tower survives base blast in budget",
   t.topY>byId("t4").height*0.8&&t.cost<=byId("t4").budget,
   "cost="+t.cost+" topY="+t.topY.toFixed(1)+" broken="+t.sim.brokenCount);
 t=refTower(byId("t5"),5);
 check("reference: The Needle survives wind in budget",
   t.topY>byId("t5").height*0.8&&t.cost<=byId("t5").budget,
   "cost="+t.cost+" topY="+t.topY.toFixed(1)+" broken="+t.sim.brokenCount);
 t=refTower(byId("t6"),5);
 check("reference: 90% Base tower still standing after blast in budget",
   t.topY>byId("t6").height*0.55&&t.cost<=byId("t6").budget,
   "cost="+t.cost+" topY="+t.topY.toFixed(1)+" "+(t.sim.blastStats?JSON.stringify(t.sim.blastStats):""));
}

console.log("== ui friendliness (v1.6) ==");
{
 check("material buttons show $/m cost + tooltip",html.includes('class="cost"')&&html.includes("MAT_TIPS"));
 check("tool buttons have tooltips",html.includes("TOOL_TIPS"));
 check("empty-state examples in tools panel",html.includes("data-exmain")&&html.includes("Start from an example"));
 check("empty-canvas hint",html.includes("Empty canvas"));
 check("mobile touch targets >=44px",html.includes("#tools button{min-height:44px"));
 check("focus-visible outlines",html.includes("focus-visible"));
 check("header icon buttons aria-labelled",html.includes('aria-label="Undo"')&&html.includes('aria-label="Reset simulation"'));
 check("adaptive substeps only for large structures",html.includes("mc>900?8:mc>500?10:14"));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
