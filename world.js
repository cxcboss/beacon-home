import * as T from './vendor/three.module.js';
import {RoundedBoxGeometry} from './vendor/addons/geometries/RoundedBoxGeometry.js';
import {makeRobot,coreMesh,piece,palette} from './robot.js';
import {TILE,tilePos,START,layoutFor} from './map.js';
import {hazardState,MOORING_RADIUS} from './simulation.js';
import {mergeGeometries} from './vendor/addons/utils/BufferGeometryUtils.js';
export class World {
 constructor(cv,mode='play',contract=0,reuse=null){
 this.cv=cv;this.mode=mode;this.layout=layoutFor(contract);const {grid:GRID,cores:CORES,hazards:HAZARDS,props:EXTRA_PROPS,plants:PLANT_LOCATIONS,reactors:REACTOR_LOCATIONS,bridges:BRIDGE_CELLS,gates:GATES,eachTile,isFloor,deep}=this.layout;
let probe=reuse?reuse.getContext():document.createElement('canvas').getContext('webgl2'),gpu='';if(probe){let e=probe.getExtension('WEBGL_debug_renderer_info');gpu=e?String(probe.getParameter(e.UNMASKED_RENDERER_WEBGL)||''):'';if(!reuse)probe.getExtension('WEBGL_lose_context')?.loseContext()}let software=/swiftshader|llvmpipe|software/i.test(gpu);
 const renderer=reuse||new T.WebGLRenderer({canvas:cv,antialias:mode!=='play'||!software,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,mode==='play'?(software?1.1:1.65):1.5));renderer.setSize(innerWidth,innerHeight,false);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,innerWidth/innerHeight,.1,120);
scene.background=new T.Color(deep?0x162c3d:0x102a35);scene.fog=new T.Fog(deep?0x162c3d:0x102a35,30,68);
scene.add(new T.HemisphereLight(0xe0f4ed,0x3a4e56,1.85));const sun=new T.DirectionalLight(0xffe4bc,3.0);sun.position.set(-10,18,6);scene.add(sun);
const rim=new T.DirectionalLight(0x8eddec,.9);rim.position.set(8,8,-12);scene.add(rim);
// Authored low-res environment for consistent ceramic highlights; no real-world photo needed.
const env=new Uint8Array(128*64*4);for(let y=0;y<64;y++)for(let x=0;x<128;x++){let i=(y*128+x)*4,theta=x/128*Math.PI*2,top=Math.max(0,1-y/42),lit=Math.exp(-Math.pow((theta-.92)/.39,2))*Math.exp(-Math.pow((y-17)/12,2));env[i]=Math.round(51+top*84+lit*90);env[i+1]=Math.round(70+top*85+lit*75);env[i+2]=Math.round(76+top*91+lit*65);env[i+3]=255}
const envTex=new T.DataTexture(env,128,64);envTex.colorSpace=T.SRGBColorSpace;envTex.mapping=T.EquirectangularReflectionMapping;envTex.needsUpdate=true;scene.environment=envTex;scene.environmentIntensity=.5;
const std=(c,r=.65,m=.04)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m}),glow=(c,i=.55)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.4});
const lam=(c)=>new T.MeshLambertMaterial({color:c});
 const floorA=lam(0x263f47),floorB=lam(0x34505a),edge=lam(0x1c343b),cream=lam(0xc1c4ad),dark=lam(0x253e46),orange=lam(0xc38543),teal=glow(0x79dcd1,.45),blue=glow(0x65b7de,.42),amber=glow(0xe5ba73,.4);
const rounded=(w,h,d,r=.09)=>new RoundedBoxGeometry(w,h,d,2,r);
function rb(g,m,x,y,z,w,h,d,r=.09){return piece(g,rounded(w,h,d,r),m,x,y,z)}
function box(g,m,x,y,z,w,h,d){return piece(g,new T.BoxGeometry(w,h,d),m,x,y,z)}
function cylinder(g,m,x,y,z,a,b,h,n=20){return piece(g,new T.CylinderGeometry(a,b,h,n),m,x,y,z)}
function ring(g,m,x,y,z,r,width){let a=piece(g,new T.RingGeometry(r-width,r,48),m,x,y,z);a.rotation.x=-Math.PI/2;return a}
// A small handmade repeatable ceramic panel texture replaces thousands of tiny
// aliased raised line/bolt triangles, leaving the hero and functional props 3D.
const panelCanvas=document.createElement('canvas');panelCanvas.width=panelCanvas.height=128;let pc=panelCanvas.getContext('2d');pc.fillStyle='#d0d0d0';pc.fillRect(0,0,128,128);pc.fillStyle='#f1f1f1';pc.beginPath();pc.roundRect(4,4,120,120,8);pc.fill();pc.strokeStyle='#e2e2e2';pc.lineWidth=2;pc.stroke();pc.strokeStyle='#c6c6c6';pc.lineWidth=2;pc.beginPath();pc.moveTo(19,114);pc.lineTo(108,114);pc.stroke();pc.fillStyle='#bcbcbc';for(let x of [13,115])for(let y of [13,115]){pc.beginPath();pc.arc(x,y,2.1,0,Math.PI*2);pc.fill()};let panelTex=new T.CanvasTexture(panelCanvas);panelTex.colorSpace=T.SRGBColorSpace;panelTex.anisotropy=Math.min(2,renderer.capabilities.getMaxAnisotropy());
const floorMat=(c)=>new T.MeshLambertMaterial({color:c,map:panelTex});
const floorGeo=new T.BoxGeometry(TILE-.035,.15,TILE-.035),baseGeo=new T.BoxGeometry(TILE-.035,.40,TILE-.035);
let floors=[[],[],[],[],[]],bases=[],edges=[],accents=[],bolts=[];
eachTile((i,j,p)=>{let zone=BRIDGE_CELLS.some(([bi,bj])=>bi===i&&bj===j)?4:j<=(deep?2:3)?1:i<=5&&j>=(deep?3:5)&&j<=9?2:i>=(deep?9:10)&&j>=(deep?3:5)&&j<=9?3:0;
 floors[zone].push([p.x,-.075,p.z]);bases.push([p.x,-.345,p.z]);
 if((i+j)%3===0)for(let sign of [-1,1])bolts.push([p.x+sign*.94,.007,p.z-.94]);
 for(let [di,dj]of [[-1,0],[1,0],[0,-1],[0,1]])if(!isFloor(i+di,j+dj)){
  let x=p.x+di*TILE*.5,z=p.z+dj*TILE*.5;
  edges.push([x,.09,z,di?.16:TILE+.06,.26,di?TILE:.16]);
  if((i+j)%4===0)accents.push([x,.235,z,di?.12:.64,.08,di?.64:.12]);
 }
});
function instances(geo,mat,rows,scaled=false){let mesh=new T.InstancedMesh(geo,mat,rows.length),M=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3(1,1,1);rows.forEach((a,i)=>{v.set(...a.slice(0,3));if(scaled)s.set(a[3],a[4],a[5]);M.compose(v,q,s);mesh.setMatrixAt(i,M)});scene.add(mesh);return mesh}
instances(baseGeo,edge,bases);instances(floorGeo,floorMat(0x31535d),floors[0]);instances(floorGeo,floorMat(0x695c43),floors[1]);instances(floorGeo,floorMat(0x416859),floors[2]);instances(floorGeo,floorMat(0x416776),floors[3]);instances(floorGeo,floorMat(0x82704b),floors[4]);instances(new T.BoxGeometry(1,1,1),cream,edges,true);instances(new T.BoxGeometry(1,1,1),teal,accents,true);
// Copper causeways have physical floor width and an inlaid transverse threshold.
for(let [i,j] of BRIDGE_CELLS){let p=tilePos(i,j);if(deep){for(let side of [-1,1]){box(scene,orange,p.x+side*.9,.02,p.z,.08,.035,2.30);for(let k of [-1,1]){let o=box(scene,cream,p.x+side*.52,.022,p.z+k*.49,.12,.03,.56);o.rotation.y=side*.55}}}else for(let d of [-1,1]){box(scene,orange,p.x,.016,p.z+d*.88,1.88,.025,.10);for(let k of [-1,0,1]){let o=box(scene,cream,p.x+k*.54,.018,p.z+d*.53,.23,.026,.10);o.rotation.y=d*.58}}} 
// The broad bypasses are calm pale-coloured rails. They physically follow tiles,
// while the short central bridge carries real alternating pulse rings.
if(deep)for(let j of [3,4,5,6,7,8,9])for(let i of [4,10])if(isFloor(i,j)){let p=tilePos(i,j);box(scene,teal,p.x,.016,p.z,.11,.022,1.72);}

// Exterior amber status capsules and under-floor supporting plinths form a
// sculptural station, not a bare floating game plane.
let supports=[];for(let j=0;j<GRID.length;j+=2)for(let i=0;i<GRID[j].length;i+=2)if(isFloor(i,j)){let p=tilePos(i,j);supports.push([p.x,-.80,p.z,1.22,.82,1.22])}
instances(new T.BoxGeometry(1,1,1),dark,supports,true);
// Central corridor route inlay: real floor design, no walls hiding player.
for(let j=1;j<=12;j++){let p=tilePos(7,j);if(j%2===0&&isFloor(7,j))box(scene,teal,p.x,.016,p.z,.10,.028,.68)}
// Home dock: architectural ring with physical ramp and four structural pylons.
let home=START;const station=new T.Group();station.position.set(home.x,0,home.z);scene.add(station);
cylinder(station,dark,0,.065,0,1.93,2.0,.12,32);cylinder(station,cream,0,.132,0,1.68,1.76,.12,32);
ring(station,teal,0,.205,0,1.62,.11);ring(station,dark,0,.208,0,.78,.10);ring(station,orange,0,.207,0,1.21,.045);
 for(let k=0;k<8;k++){let a=k*Math.PI/4,mm=box(station,orange,Math.cos(a)*1.32,.21,Math.sin(a)*1.32,.11,.026,.18);mm.rotation.y=-a}

for(let k=0;k<4;k++){let a=k*Math.PI/2+Math.PI/4,x=Math.cos(a)*1.74,z=Math.sin(a)*1.74;rb(station,cream,x,.34,z,.32,.52,.32,.07);rb(station,teal,x,.63,z,.18,.1,.18,.035)}
let moorMat=new T.MeshBasicMaterial({color:0x8ce7cf,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide}),moor=ring(station,moorMat,0,.030,0,MOORING_RADIUS,.075);
// Three ceramic receptacles glow only for real banked or persisted restoration.
let bankLights=[];for(let [i,col] of [0x70c99b,0x72bbdd,0xe6b961].entries()){let x=(i-1)*.73,z=1.25,mat=new T.MeshStandardMaterial({color:0x647775,roughness:.53,emissive:0x000000});cylinder(station,dark,x,.25,z,.19,.23,.075,16);let a=cylinder(station,mat,x,.29,z,.13,.16,.09,16);bankLights.push({a,mat,col})}
// Room identity: botanical lab west, coolant turbines east, deep crystal array.
// Decorative pieces stay at outer tile edges, keep navigable center clear.
const greenLeaf=std(0x6fae88,.65),greenDark=std(0x4d916d,.75),fol=std(0x9bc9a1,.65);
function plantPot(x,z){let g=new T.Group();g.position.set(x,0,z);scene.add(g);cylinder(g,cream,0,.18,0,.44,.40,.35,16);cylinder(g,dark,0,.37,0,.32,.32,.08,16);
 for(let j=0;j<5;j++){let a=j*Math.PI*2/5,o=piece(g,new T.SphereGeometry(.22,12,8),[greenLeaf,greenDark,fol][j%3],Math.cos(a)*.18,.58+(j%2)*.10,Math.sin(a)*.18);o.scale.set(.64,1.5,.38);o.rotation.z=.30*Math.cos(a);o.rotation.x=.30*Math.sin(a)}}
for(let p of PLANT_LOCATIONS)plantPot(p.x,p.z);
function reactor(x,z,color){let g=new T.Group();g.position.set(x,0,z);scene.add(g);rb(g,dark,0,.22,0,1.09,.44,1.09,.14);cylinder(g,cream,0,.65,0,.40,.49,.58,18);cylinder(g,color,0,.98,0,.34,.35,.13,20);cylinder(g,dark,0,1.07,0,.39,.39,.09,20);for(let k=0;k<4;k++){let a=k*Math.PI/2;rb(g,cream,Math.sin(a)*.30,1.22,Math.cos(a)*.30,.10,.26,.10,.03)}}
for(let p of REACTOR_LOCATIONS)reactor(p.x,p.z,blue);
// Larger room centerpieces, authored shapes with real collision radii.
for(let p of EXTRA_PROPS){
 let g=new T.Group();g.position.set(p.x,0,p.z);scene.add(g);
 if(p.kind==='planter'){
  rb(g,cream,0,.20,0,1.22,.40,1.15,.18);rb(g,dark,0,.40,0,1.08,.12,1.0,.12);
  for(let k=0;k<8;k++){let a=k*Math.PI*.25,o=piece(g,new T.SphereGeometry(.27,14,8),[greenLeaf,greenDark,fol][k%3],Math.cos(a)*.23,.69+(k%3)*.16,Math.sin(a)*.23);o.scale.set(.70,1.65,.37);o.rotation.z=.42*Math.cos(a);o.rotation.x=.42*Math.sin(a)}
  let collar=piece(g,new T.TorusGeometry(.49,.042,8,24),teal,0,.49,0);collar.rotation.x=Math.PI/2;
 }else if(p.kind==='coolant'){
  rb(g,dark,0,.22,0,1.26,.44,1.12,.14);cylinder(g,cream,0,.72,0,.49,.55,.75,20);
  cylinder(g,blue,0,1.12,0,.43,.43,.11,20);cylinder(g,dark,0,1.22,0,.54,.54,.10,20);
  for(let k=0;k<6;k++){let a=k*Math.PI/3;let b=rb(g,cream,Math.cos(a)*.25,1.31,Math.sin(a)*.25,.47,.085,.11,.035);b.rotation.y=-a+.42}
  for(let k=0;k<6;k++){let a=k*Math.PI/3;let part=rb(g,underTone(),Math.cos(a)*.48,.68,Math.sin(a)*.48,.08,.45,.065,.02);part.rotation.y=-a}
  function underTone(){return dark}
 }else{
  rb(g,dark,0,.20,0,1.23,.4,1.21,.13);rb(g,cream,0,.84,0,.78,1.2,.70,.17);
  rb(g,amber,0,.99,.37,.40,.61,.08,.09);rb(g,dark,0,1.50,0,.65,.11,.61,.07);
 }
}
// Capsules in the transition corridor visually announce the direction.
for(let j of [7,10]){let a=tilePos(6,j),b=tilePos(9,j);if(isFloor(6,j)&&isFloor(9,j)){for(let p of [a,b]){box(scene,orange,p.x,.014,p.z,.15,.022,1);box(scene,teal,p.x,.017,p.z,.08,.028,.62)}}}
// Distinct observatory landmark: open radial arch around the physical central
// passage, and a large lens behind the north landing, entirely outside walking.
let rotor=null,rotorMat=null,archMat=null;
if(!deep){
 let vault=tilePos(7,1),vg=new T.Group();vg.position.set(vault.x,0,vault.z-TILE*.23);scene.add(vg);
 for(let side of [-1,1]){rb(vg,dark,side*2.2,.35,0,1.04,.7,1.15,.16);rb(vg,cream,side*2.2,1.13,0,.58,1.7,.65,.15);rb(vg,amber,side*2.2,1.4,.36,.26,.65,.08,.045)}
 let arc=[];for(let i=0;i<=20;i++){let a=Math.PI*i/20;arc.push(new T.Vector3(Math.cos(a)*2.2,1.5+Math.sin(a)*1.28,0))}
 piece(vg,new T.TubeGeometry(new T.CatmullRomCurve3(arc),24,.19,8,false),cream);piece(vg,new T.TubeGeometry(new T.CatmullRomCurve3(arc.map(v=>new T.Vector3(v.x,v.y,.18))),24,.075,6,false),amber);
}else{
 let g=new T.Group();g.position.set(0,0,-2.45);scene.add(g);
 // Legs are in the voids beside the real one-tile passage: clear foot space.
 for(let sign of [-1,1]){rb(g,dark,sign*2.55,-.43,0,1.12,1.2,1.45,.16);rb(g,cream,sign*2.55,.82,0,.53,2.70,.66,.12);rb(g,orange,sign*2.55,1.44,.37,.18,.98,.08,.045)}
 let arc=[];for(let i=0;i<=30;i++){let a=Math.PI*i/30;arc.push(new T.Vector3(Math.cos(a)*2.55,1.95+Math.sin(a)*2.25,0))}archMat=cream.clone();archMat.transparent=true;archMat.depthWrite=false;piece(g,new T.TubeGeometry(new T.CatmullRomCurve3(arc),34,.17,8,false),archMat);
 rotor=new T.Group();rotor.position.set(0,3.32,0);g.add(rotor);rotorMat=new T.MeshBasicMaterial({color:0x8bd9d2,transparent:true,depthWrite:false});for(let k=0;k<5;k++){let a=k*Math.PI*2/5,o=piece(rotor,new T.TorusGeometry(1.1,.072,5,24,Math.PI*.29),rotorMat);o.rotation.z=a}
 // Sun-lens in the far chamber, large but not a floor obstacle.
 let lens=new T.Group();lens.position.set(0,2.55,-17.64);scene.add(lens);lens.rotation.x=-.24;
 piece(lens,new T.TorusGeometry(2.58,.20,10,48),cream);piece(lens,new T.TorusGeometry(2.28,.095,8,48),orange);piece(lens,new T.TorusGeometry(1.80,.075,6,40),amber);let disk=piece(lens,new T.CircleGeometry(1.64,48),new T.MeshStandardMaterial({color:0x4e8a9c,roughness:.29,metalness:.36,side:T.DoubleSide}));for(let i=0;i<10;i++){let a=i*Math.PI*.2,m=box(lens,cream,Math.cos(a)*2.17,Math.sin(a)*2.17,.12,.15,.52,.12);m.rotation.z=a-Math.PI*.5}
 piece(lens,new T.IcosahedronGeometry(.7,1),new T.MeshStandardMaterial({color:0xeec581,emissive:0xe9aa57,emissiveIntensity:.3,roughness:.36,metalness:.12}),0,0,.20);
 // Wide gold radial motif at the chamber, floor-safe with no fake bridge.
 let rad=tilePos(7,2);ring(scene,orange,rad.x,.022,rad.z,1.96,.10);ring(scene,cream,rad.x,.025,rad.z,1.58,.045);
}
let gates=[];
function batchLocal(group){let m=new Map();for(let o of [...group.children])if(o.isMesh){o.updateMatrix();let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);if(!m.has(o.material))m.set(o.material,[]);m.get(o.material).push(g);group.remove(o)}for(let [mat,rows] of m){let g=mergeGeometries(rows,false);if(g)piece(group,g,mat);else for(let q of rows)piece(group,q,mat)}}
for(let spec of GATES){let gate=new T.Group();gate.position.set(spec.x,0,spec.z);scene.add(gate);let panel=new T.Group();gate.add(panel);let hs=spec.width*.5-.05,half=spec.width*.5;
 for(let sign of [-1,1]){rb(gate,dark,sign*hs,.32,0,.52,.64,.63,.12);rb(gate,cream,sign*hs,.8,0,.37,1.45,.45,.09);rb(panel,cream,sign*half*.5,.75,0,half-.09,1.47,.29,.11);rb(panel,dark,sign*half*.5,.88,.18,half-.42,.88,.12,.09);for(let k of [-1,0,1])rb(panel,orange,sign*half*.5+k*(half*.21),.91,.25,.12,.67,.07,.04)}
 let mat=new T.MeshStandardMaterial({color:0xe2aa65,emissive:0xc78844,emissiveIntensity:.22,roughness:.42});for(let sign of [-1,1])rb(gate,mat,sign*hs,1.55,0,.24,.15,.25,.06);batchLocal(panel);batchLocal(gate);gates.push({gate,panel,mat})}
let pedestalMat=new T.MeshLambertMaterial({vertexColors:true});function mergePedestal(g){let rows=[...g.children].filter(o=>o.isMesh&&o.material.isMeshLambertMaterial);if(rows.length<2)return;let parts=rows.map(o=>{o.updateMatrix();let a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();a.applyMatrix4(o.matrix);let n=a.attributes.position.count,c=o.material.color,data=new Float32Array(n*3);for(let j=0;j<n;j++){data[j*3]=c.r;data[j*3+1]=c.g;data[j*3+2]=c.b}a.setAttribute('color',new T.BufferAttribute(data,3));return a}),m=mergeGeometries(parts,false);if(m){for(let o of rows)g.remove(o);piece(g,m,pedestalMat)}}
const tier={leaf:0x76d8a6,cool:0x65c6e7,sun:0xe9bd66},coreObjs=[];
for(let c0 of CORES){let g=new T.Group();g.position.set(c0.x,0,c0.z);scene.add(g);cylinder(g,dark,0,.044,0,.53,.58,.088,6);cylinder(g,cream,0,.103,0,.40,.45,.041,6);let footMat=new T.MeshBasicMaterial({color:tier[c0.type],side:T.DoubleSide});ring(g,footMat,0,.129,0,.40,.073);mergePedestal(g);
 let core=coreMesh(tier[c0.type],c0.type==='sun'?.55:.46,c0.type);core.position.y=1.12;g.add(core);let focusMat=new T.MeshBasicMaterial({color:tier[c0.type],transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false}),focus=ring(g,focusMat,0,.025,0,.67,.06);focus.visible=false;coreObjs.push({g,core,c0,focus,focusMat})}
let hazards=[];
for(let h of HAZARDS){let mat=new T.MeshBasicMaterial({color:0xe7b45a,transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false}),area=new T.MeshBasicMaterial({color:0xe8a754,transparent:true,opacity:.08,side:T.DoubleSide,depthWrite:false});let r=ring(scene,mat,h.x,.024,h.z,h.r,.10),fill=piece(scene,new T.CircleGeometry(h.r-.10,36),area,h.x,.021,h.z);fill.rotation.x=-Math.PI/2;
 let ticks=new T.Group();scene.add(ticks);for(let i=0;i<8;i++){let a=Math.PI*2*i/8;rb(ticks,orange,h.x+Math.cos(a)*h.r,.026,h.z+Math.sin(a)*h.r,.17,.035,.17,.035)}batchLocal(ticks);hazards.push({h,r,fill,mat,area,ticks})
}
// Shadow contact textures make a grounded miniature, no real-time shadow cost.
let can=document.createElement('canvas');can.width=can.height=64;let c=can.getContext('2d'),gr=c.createRadialGradient(32,32,5,32,32,31);gr.addColorStop(0,'#142d36cc');gr.addColorStop(.6,'#142d3655');gr.addColorStop(1,'#142d3600');c.fillStyle=gr;c.fillRect(0,0,64,64);let tex=new T.CanvasTexture(can);
 const shadowM=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.65}),sRows=[...PLANT_LOCATIONS.map(p=>({...p,r:.8})),...REACTOR_LOCATIONS.map(p=>({...p,r:.92})),...EXTRA_PROPS.map(p=>({...p,r:1.0})),...CORES.map(p=>({...p,r:.55}))];
 let shadowGeo=new T.PlaneGeometry(1,1);shadowGeo.rotateX(-Math.PI/2);
 instances(shadowGeo,shadowM,sRows.map(p=>[p.x,.017,p.z,p.r*2,1,p.r*2]),true);
// Sculptural exterior apparatus: fixed at y<0 or beyond tiles, never a target.
const underMetal=std(0x3c626e,.63,.20),underCream=std(0x94a9a0,.58,.16);
function cable(nodes,material,r=.10){let pts=nodes.map(n=>new T.Vector3(...n));return piece(scene,new T.TubeGeometry(new T.CatmullRomCurve3(pts),32,r,6,false),material)}
if(!deep){
for(let j=0;j<3;j++){
 let z=8.3-j*7.1,sign=j%2?1:-1,x=sign*(3.4+j*.33);
 cable([[x,-.55,z+2.9],[sign*5.0,-1.35,z+1.2],[sign*6.9,-1.35,z-1.0],[sign*9.2,-.5,z-2.6]],underMetal,.13);
 cable([[x,-.74,z+2.7],[sign*5.1,-1.65,z+1.0],[sign*7.1,-1.65,z-1.0],[sign*9.2,-.70,z-2.5]],underCream,.065);
}
for(let i=0;i<3;i++){
 let x=-13.9,z=(i-1)*3.5-1.0;rb(scene,underMetal,x,-.44,z,1.67,1.1,2.3,.15);
 cylinder(scene,underCream,x,.16,z,.60,.67,1.2,20);cylinder(scene,teal,x,.77,z,.49,.49,.09,20);
 let o=piece(scene,new T.SphereGeometry(.38,16,10),greenLeaf,x,.82,z);o.scale.set(.90,1.19,.90)
}
for(let i=0;i<3;i++){let x=16.2,z=(i-1)*3.4-1.1;rb(scene,underMetal,x,-.40,z,1.56,1.05,2.46,.15);let g=cylinder(scene,underCream,x,.22,z,.55,.60,2.1,20);g.rotation.z=Math.PI/2;let c=cylinder(scene,blue,x,.22,z,.38,.38,.11,20);c.rotation.z=Math.PI/2}
let mast=piece(scene,new T.CylinderGeometry(.72,1.04,.36,20),underMetal,0,-.36,START.z+3.65);cable([[0,-.2,START.z+3.64],[-1,-.4,START.z+4.5],[-2,-.7,START.z+4.9]],underCream,.075);
}
else{for(let side of [-1,1]){cable([[side*3.1,-1.1,7.8],[side*3.1,-1.7,2],[side*3.1,-1.45,-3.8],[side*3.4,-.8,-8.2]],underMetal,.16);cable([[side*3.45,-1.22,7.8],[side*3.4,-1.8,2],[side*3.55,-1.6,-3.8],[side*3.7,-.82,-8.2]],underCream,.08);}}
// Distant, deliberately understated ceramic-shaped moon; never collides or competes with the floor.
let moon=new T.Group();moon.position.set(-21,-13,-32);scene.add(moon);piece(moon,new T.SphereGeometry(13,36,20),lam(0x36545d));
let moonRing=piece(moon,new T.RingGeometry(15.5,16.1,70),new T.MeshBasicMaterial({color:0x527078,side:T.DoubleSide,transparent:true,opacity:.25,depthWrite:false}));moonRing.rotation.x=-1.13;moonRing.rotation.z=.46;
// Sector entrances are sculpted, low-profile geometric wayfinding; no text or forced route.
function marker(x,z,mat,dir){for(let k of [-1,1]){let o=box(scene,mat,x+k*.22,.024,z,.11,.035,.62);o.rotation.y=dir+k*.58}};
if(!deep){marker(-5.15,0,teal,-Math.PI/2);marker(7.55,-.35,blue,Math.PI/2);marker(.45,-8.75,amber,0)}else{marker(-6.1,5,teal,0);marker(6.1,5,blue,0);marker(0,-1.5,amber,0)}
let stars=[],colors=[];let state=78331;for(let i=0;i<600;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;let x=(state/4294967296-.5)*95;state=(Math.imul(state,1664525)+1013904223)>>>0;let z=(state/4294967296-.5)*95;stars.push(x,-3.6,z);let b=.3+(state%10)*.033;colors.push(b*.6,b*.82,b)}
let sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(stars,3));sg.setAttribute('color',new T.Float32BufferAttribute(colors,3));scene.add(new T.Points(sg,new T.PointsMaterial({size:.065,vertexColors:true,transparent:true,opacity:.55,sizeAttenuation:true})));
const robot=makeRobot();scene.add(robot.group);
if(software&&mode==='play'){
 const reduced=new Map();for(let root of [robot.group,...coreObjs.map(o=>o.core)])root.traverse(o=>{let m=o.material;if(!o.isMesh||!m?.isMeshPhysicalMaterial)return;if(!reduced.has(m)){let z=new T.MeshStandardMaterial({color:m.color,roughness:m.roughness,metalness:m.metalness,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity,flatShading:m.flatShading});reduced.set(m,z)}o.material=reduced.get(m)})

 // Software-only opaque articulation batching: keep separate reflective visor
 // and emissive eyes, combine the cream/accent/metal body surfaces by vertex
 // colour. Hardware still renders the original physical materials.
 const bodyMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.13});
 for(let part of [robot.upper,robot.head,...robot.arms,...robot.legs]){let rows=[...part.children].filter(o=>o.isMesh&&o.material.isMeshStandardMaterial&&!o.material.map&&o.material.emissive.getHex()===0&&!(o.material.roughness<.27&&o.material.metalness>.4));if(rows.length<2)continue;let ps=rows.map(o=>{o.updateMatrix();let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);let n=g.attributes.position.count,c=o.material.color,b=new Float32Array(n*3);for(let j=0;j<n;j++){b[j*3]=c.r;b[j*3+1]=c.g;b[j*3+2]=c.b}g.setAttribute('color',new T.BufferAttribute(b,3));if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));return g}),geo=mergeGeometries(ps,false);if(geo){for(let o of rows)part.remove(o);piece(part,geo,bodyMat)}}
}const pos=mode==='deep'?tilePos(7,4):mode==='west'?tilePos(4,8):START;
robot.group.position.set(pos.x,mode==='base'||mode==='detail'?.21:.04,pos.z+.18);robot.group.rotation.y=mode==='detail'?Math.PI*.86:0;
let shadow=piece(scene,new T.PlaneGeometry(1.65,1.5),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),pos.x,.025,pos.z);shadow.rotation.x=-Math.PI/2;
if(mode==='detail'){document.body.classList.add('artdetail');camera.position.set(pos.x+3.5,3.5,pos.z+5.2);camera.lookAt(pos.x,1.0,pos.z);camera.fov=42}
else{camera.position.set(pos.x+3.6,14.8,pos.z+10.9);camera.lookAt(pos.x-.65,.2,pos.z-3.3)}
// Runtime static culling and batching. Art sample can retain identical
// scene shapes while mobile render cost is reduced; dynamic animations remain local.
if(mode==='play'){
 let dynamic=new Set([robot.group,shadow,moor,...coreObjs.map(o=>o.g),...hazards.flatMap(h=>[h.r,h.fill,h.ticks]),...gates.map(g=>g.gate),...bankLights.map(v=>v.a),rotor].filter(Boolean));let batches=new Map(),vertexMat=new T.MeshLambertMaterial({vertexColors:true});
 scene.updateMatrixWorld(true);
 function dynamicAncestor(o){for(let p=o;p;p=p.parent)if(dynamic.has(p))return true;return false}
 scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.material.transparent||Array.isArray(o.material)||dynamicAncestor(o))return;
  let q=new T.Vector3().setFromMatrixPosition(o.matrixWorld),colored=!o.material.map&&(o.material.isMeshLambertMaterial||software&&o.material.isMeshStandardMaterial&&!o.material.isMeshPhysicalMaterial&&o.material.roughness>=.50&&o.material.metalness<=.25&&o.material.emissive.getHex()===0),key=(colored?'lambert-vertex':o.material.uuid)+'|'+Math.floor(q.x/10)+','+Math.floor(q.z/10),list=batches.get(key)||[];if(!batches.has(key))batches.set(key,list);list.push(o)
 });
 for(let [key,list] of batches){if(list.length<2)continue;let color=key.startsWith('lambert-vertex'),parts=list.map(o=>{let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(color){let n=g.attributes.position.count,arr=new Float32Array(n*3),c=o.material.color;for(let i=0;i<n;i++){arr[i*3]=c.r;arr[i*3+1]=c.g;arr[i*3+2]=c.b}g.setAttribute('color',new T.BufferAttribute(arr,3));if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2))}return g}),g=mergeGeometries(parts,false);if(g){for(let o of list)o.parent.remove(o);piece(scene,g,color?vertexMat:list[0].material)}}
}
this.renderer=renderer;this.scene=scene;this.camera=camera;this.robot=robot;this.coreObjs=coreObjs;this.hazards=hazards;this.shadow=shadow;this.station=station;this.gates=gates;this.gateLift=1;this.rotor=rotor;this.rotorMat=rotorMat;this.archMat=archMat;this.moor=moor;this.moorMat=moorMat;let contactMat=new T.MeshBasicMaterial({color:0xeac585,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide}),contact=piece(scene,new T.RingGeometry(.72,.90,30,1,-1.12,2.24),contactMat);contact.rotation.x=-Math.PI/2;contact.visible=false;this.contact=contact;this.contactMat=contactMat;
  let cueShape=new T.Shape();cueShape.moveTo(-.20,-.12);cueShape.lineTo(0,.22);cueShape.lineTo(.20,-.12);cueShape.lineTo(.10,-.12);cueShape.lineTo(0,.03);cueShape.lineTo(-.10,-.12);cueShape.closePath();let cueGeo=new T.ShapeGeometry(cueShape);cueGeo.rotateX(-Math.PI/2);
  this.routeMat=new T.MeshBasicMaterial({color:0xb4e9db,transparent:true,opacity:.72,side:T.DoubleSide,depthWrite:false});this.route=new T.InstancedMesh(cueGeo,this.routeMat,10);this.route.count=0;this.route.frustumCulled=false;scene.add(this.route);this.routeTmp=new T.Object3D();this.stationBeat=0;let slotGeo=new T.CircleGeometry(.13,6);slotGeo.rotateX(-Math.PI/2);this.slots=new T.InstancedMesh(slotGeo,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),8);for(let i=0;i<8;i++){let a=i*Math.PI/4;this.slots.setMatrixAt(i,new T.Matrix4().makeTranslation(START.x+Math.cos(a)*.94,.22,START.z+Math.sin(a)*.94));this.slots.setColorAt(i,new T.Color(0x627c7a))}this.slots.instanceMatrix.needsUpdate=true;this.slots.instanceColor.needsUpdate=true;scene.add(this.slots);this.slotCount=-1;
this.bankLights=bankLights;this.persistent=[false,false,false];
 this.camPos=camera.position.clone();this.camAim=new T.Vector3(pos.x-.65,.2,pos.z-3.3);this.first=true;this.cargoKey='';this.fx=[];this.beaconObj=null;this.lastTime=-1;this.q=mode==="play"?(software?1.1:1.65):1.5;this.software=software;this.frames=[];this.needs=true;
 camera.updateProjectionMatrix();renderer.render(scene,camera);
 this.artQA={ready:true,renderer,scene,robot,camera,coreObjs,triangles:renderer.info.render.triangles,draws:renderer.info.render.calls};
 }
 dispose(keepRenderer=false){const gs=new Set(),ms=new Set(),ts=new Set();this.scene.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)for(let m of(Array.isArray(o.material)?o.material:[o.material])){ms.add(m);for(let v of Object.values(m))if(v?.isTexture)ts.add(v)}});if(this.scene.environment)ts.add(this.scene.environment);for(let g of gs)g.dispose();for(let m of ms)m.dispose();for(let t of ts)t.dispose();if(keepRenderer)this.renderer.renderLists.dispose();else this.renderer.dispose()}
 resize(){let r=this.cv.getBoundingClientRect();this.renderer.setPixelRatio(Math.min(this.q,devicePixelRatio||1));this.renderer.setSize(Math.max(1,r.width),Math.max(1,r.height),false);this.camera.aspect=r.width/Math.max(1,r.height);this.camera.updateProjectionMatrix()}
 reset(){this.stationBeat=0;this.route.count=0;this.slotCount=-1;this.first=true;this.gateLift=1;this.cargoKey='';while(this.robot.cargo.children.length)dropOwned(this.robot.cargo.children[0]);if(this.beaconObj){dropOwned(this.beaconObj);this.beaconObj=null}for(let o of this.fx)dropOwned(o.group);this.fx=[]}
 event(e,s){
  if(e.type==='pickup'){let q=this.coreObjs.find(o=>o.c0.id===e.id);if(q){let a=coreMesh({leaf:0x76d8a6,cool:0x65c6e7,sun:0xe9bd66}[e.kind]||0x79dcd1,.28,e.kind);this.scene.add(a);this.fx.push({group:a,from:new T.Vector3(q.c0.x,1.12,q.c0.z),age:0,dur:.55,type:'pickup'})}}
  if(e.type==='gate'){/* The dynamic shutter visibly retracts as a real simulation state changes. */}
  if(e.type==='deposit'){let kind=e.kinds[0],col={leaf:0x76d8a6,cool:0x65c6e7,sun:0xe9bd66}[kind],a=piece(this.scene,new T.OctahedronGeometry(.27),new T.MeshBasicMaterial({color:col}),s.player.x,1.18,s.player.z);
    let ang=e.slot*Math.PI/4,radius=.94;this.fx.push({group:a,from:new T.Vector3(s.player.x,1.18,s.player.z),to:new T.Vector3(START.x+Math.cos(ang)*radius,.26,START.z+Math.sin(ang)*radius),age:0,dur:.36,type:'dockFlow'});
    let mark=piece(this.scene,new T.RingGeometry(e.threshold?1.3:.65,e.threshold?1.46:.76,40),new T.MeshBasicMaterial({color:e.threshold?0xffd184:col,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}),START.x,.242,START.z);mark.rotation.x=-Math.PI/2;this.fx.push({group:mark,age:0,dur:e.threshold?.9:.4,type:'deposit'});this.stationBeat=s.time+(e.threshold?.9:.36);
  }
 }
 groundY(p){let d=Math.hypot(p.x-START.x,p.z-START.z);return .04+Math.max(0,.17*Math.min(1,(1.96-d)/.27))}
 observe(raw,active){if(!active||raw<=0||raw>1)return;this.frames.push(raw);if(this.frames.length>30)this.frames.shift();if(this.frames.length===30&&this.frames.filter(x=>x>.052).length>16&&this.q>.75){this.q=this.q>1.3?1.3:this.q>1.05?1.0:this.q>.88?.88:.75;this.resize();this.frames=[]}}
 render(s,dt){
  let p=s.player,r=this.robot;let v=Math.hypot(p.vx,p.vz),a=clamp(v/4.6,0,1),walk=p.walk;
  r.group.position.set(p.x,this.groundY(p),p.z);r.group.rotation.y=p.angle;
  r.upper.position.y=.027*Math.abs(Math.sin(walk))*a;r.upper.rotation.z=Math.sin(walk)*.035*a;r.upper.rotation.x=s.contact?-.085*s.contact.push:0;let ct=s.contact;this.contact.visible=!!ct;if(ct){this.contact.position.set(p.x,this.groundY(p)-.012,p.z);this.contact.rotation.z=Math.atan2(ct.nz,-ct.nx);this.contactMat.opacity=.58+.28*ct.push}this.moorMat.opacity=s.canEnd?.92:.23;this.moorMat.color.setHex(s.goalMet?0xffd184:0x8aead4);
  // A subtle local trail, stronger on contact; points are never projected
  // across voids. No straight-line global home arrow.
  let route=s.state==='play'&&s.cargo.length&&!s.atHome?s.homeRoute:null, count=0;
  if(route?.points?.length){let origin=p,rem=.68,length=0;for(let target of route.points){let dx=target.x-origin.x,dz=target.z-origin.z,d=Math.hypot(dx,dz);if(d<.02){origin=target;continue}
    while(rem<=d&&count<10&&length+rem<4.6){let t=rem/d,x=origin.x+dx*t,z=origin.z+dz*t;if(!s.collision(x,z)){let o=this.routeTmp;o.position.set(x,.032,z);o.rotation.set(0,Math.atan2(-dx,-dz),0);let scale=s.blockedFor>.34?1.13+.13*Math.sin(s.time*9-count*.65):.86;o.scale.setScalar(scale);o.updateMatrix();this.route.setMatrixAt(count++,o.matrix)}rem+=.52}length+=d;rem-=d;origin=target;if(count>=10||length>4.6)break}
   this.routeMat.opacity=s.blockedFor>.34?.90:.53;this.route.instanceMatrix.needsUpdate=true
  }this.route.count=count;if(this.slotCount!==s.banked.length){this.slotCount=s.banked.length;for(let i=0;i<8;i++){this.slots.setColorAt(i,new T.Color(({leaf:0x76d8a6,cool:0x65c6e7,sun:0xe9bd66})[s.banked[i]?.type]||0x627c7a))}this.slots.instanceColor.needsUpdate=true}r.head.rotation.y=Math.sin(walk*.5)*.025*a;
  for(let i=0;i<2;i++){let k=Math.sin(walk+(i?Math.PI:0));r.legs[i].rotation.x=k*.37*a;r.arms[i].rotation.x=-k*.34*a;r.arms[i].rotation.z=(i?-.04:.04)*a}
  this.shadow.position.set(p.x,this.groundY(p)-.012,p.z);this.shadow.scale.set(1+a*.10,1,1);
  for(let o of this.coreObjs){let c=s.cores.find(c=>c.id===o.c0.id);o.g.visible=c?.state==='free';o.core.visible=c?.state==='free';if(o.core.visible){o.core.rotation.y=s.time*.8;o.core.position.y=1.12+Math.sin(s.time*2.2+o.c0.x)*.11;}o.focus.visible=!!(o.g.visible&&s.contract===0&&!s.banked.length&&!s.cargo.length&&o.c0.id==='sprout1');if(o.focus.visible){let n=.9+.18*Math.sin(s.time*4);o.focus.scale.setScalar(n);o.focusMat.opacity=.52+.20*Math.cos(s.time*4)}}
  const key=s.cargo.map(c=>c.id+':'+c.state).join(',');
  if(key!==this.cargoKey){this.cargoKey=key;while(r.cargo.children.length)dropOwned(r.cargo.children[0]);s.cargo.filter(c=>c.state==='held').forEach((c,i)=>{let o=coreMesh({leaf:0x76d8a6,cool:0x65c6e7,sun:0xe9bd66}[c.type],.20,c.type);o.position.set((i%3-1)*.25,Math.floor(i/3)*.27-.13,.11);r.cargo.add(o)})}
  for(let h of this.hazards){let show=s.contract>=h.h.level;h.r.visible=h.fill.visible=h.ticks.visible=show;if(!show)continue;let st=hazardState(h.h,s.time);if(h.last===st)continue;h.last=st;h.mat.color.setHex(st==='safe'?0x78d3c9:st==='warn'?0xe7c477:0xef8d55);h.mat.opacity=st==='safe'?.36:st==='warn'?.75:.95;h.area.color.copy(h.mat.color);h.area.opacity=st==='active'?.19:st==='warn'?.085:0}
  let locked=!s.gateOpen,target=locked?1:0;this.gateLift=this.first?target:this.gateLift+(target-this.gateLift)*(1-Math.exp(-Math.max(dt,.001)*7));for(let g of this.gates){g.panel.position.y=(this.gateLift-1)*1.7;g.panel.visible=this.gateLift>.025;if(g.locked!==locked){g.locked=locked;g.mat.color.setHex(locked?0xe2aa65:0x7edbcb);g.mat.emissive.setHex(locked?0xbf8042:0x5da99a)}}
  if(this.rotor){this.rotor.rotation.z=s.time*.35;let under=Math.abs(p.x)<1.4&&Math.abs(p.z+2.45)<1.65;this.rotorMat.opacity=under?.14:1;this.archMat.opacity=under?.50:1;let ph=hazardState(this.layout.hazards[0],s.time);if(this.rotorState!==ph){this.rotorState=ph;this.rotorMat.color.setHex(ph==='active'?0xf2a15e:ph==='warn'?0xe9c579:0x8bd9d2)}}
  for(let [i,o] of this.bankLights.entries()){let live=this.persistent[i];if(o.live===live)continue;o.live=live;o.mat.color.setHex(live?o.col:0x647775);o.mat.emissive.setHex(live?o.col:0x000000);o.mat.emissiveIntensity=live?.42:0}
  if(s.beacon&&!this.beaconObj){let g=new T.Group();g.position.set(s.beacon.x,0,s.beacon.z);this.scene.add(g);let plate=new T.MeshStandardMaterial({color:0xd7ddc8,roughness:.55}),beam=new T.MeshStandardMaterial({color:0x69decf,emissive:0x69decf,emissiveIntensity:.4,roughness:.42});
   let foot=piece(g,new T.CylinderGeometry(.26,.34,.13,16),plate,0,.065,0);piece(g,new T.CylinderGeometry(.075,.11,.82,12),plate,0,.48,0);let gem=coreMesh(0x79e8d1,.21);gem.position.y=.97;g.add(gem);let m=piece(g,new T.RingGeometry(1.19,1.28,40),new T.MeshBasicMaterial({color:0x7addd2,transparent:true,opacity:.82,side:T.DoubleSide,depthWrite:false}),0,.031,0);m.rotation.x=-Math.PI/2;this.beaconObj=g
  }
  if(this.beaconObj&&s.beacon)this.beaconObj.children.at(-1).material.opacity=s.beacon.charge>0?.82:.13;
  for(let f of this.fx){f.age+=dt;let t=clamp(f.age/f.dur,0,1);if(f.type==='pickup'){r.group.updateMatrixWorld(true);let tar=new T.Vector3();r.cargo.getWorldPosition(tar);f.group.position.copy(f.from).lerp(tar,1-Math.pow(1-t,3));f.group.position.y+=Math.sin(t*Math.PI)*.75;f.group.scale.setScalar(1-t*.28)}else if(f.type==='dockFlow'){f.group.position.copy(f.from).lerp(f.to,1-Math.pow(1-t,3));f.group.position.y+=Math.sin(t*Math.PI)*.55;f.group.scale.setScalar(1-.5*t)}else{f.group.scale.setScalar(.8+t*.9);f.group.material.opacity=(1-t)*.85}if(t>=1){dropOwned(f.group);f.dead=true}}
  this.fx=this.fx.filter(f=>!f.dead);
  let edgeFocus=clamp(-p.x*.18,-1.65,1.65),ahead=-3.3+Math.max(0,Math.min(2.35,(-p.z-5)*.27));let desired=new T.Vector3(p.x+3.6+edgeFocus,this.layout.deep?15.4:14.8,p.z+13.9+ahead),aim=new T.Vector3(p.x-.65+edgeFocus,.2,p.z+ahead);if(this.first){this.camPos.copy(desired);this.camAim.copy(aim);this.first=false}else{let z=1-Math.exp(-dt*7.8);this.camPos.lerp(desired,z);this.camAim.lerp(aim,z)}
  this.camera.position.copy(this.camPos);this.camera.lookAt(this.camAim);this.renderer.render(this.scene,this.camera)
 }
}
function dropOwned(o){if(!o)return;o.traverse(x=>{x.geometry?.dispose();if(x.material)for(let m of(Array.isArray(x.material)?x.material:[x.material]))m.dispose()});o.removeFromParent()}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
