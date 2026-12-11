import * as T from './vendor/three.module.js';
import {mergeGeometries} from './vendor/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from './vendor/addons/geometries/RoundedBoxGeometry.js';
export const palette={cream:0xe7dfc8,navy:0x1f3d4a,orange:0xe2943d,teal:0x76e0d8,steel:0x78949a,shadow:0x273e45};
const std=(c,r=.48,m=.05)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const physical=(c,r=.34,m=.2)=>new T.MeshPhysicalMaterial({color:c,roughness:r,metalness:m,clearcoat:.38,clearcoatRoughness:.3});
export function piece(parent,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
const rounded=(x,y,z,r=.08,n=3)=>new RoundedBoxGeometry(x,y,z,n,r);
const rb=(parent,m,x,y,z,w,h,d,r=.1,n=2)=>piece(parent,rounded(w,h,d,r,n),m,x,y,z);
const cy=(parent,m,x,y,z,a,b,h,segments=18)=>piece(parent,new T.CylinderGeometry(a,b,h,segments),m,x,y,z);
const sph=(parent,m,x,y,z,r,sx=1,sy=1,sz=1)=>{let o=piece(parent,new T.SphereGeometry(r,18,12),m,x,y,z);o.scale.set(sx,sy,sz);return o};
const glow=(c,power=.65)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:power,roughness:.4});
function mergeLocal(group){
 const sets=new Map();for(let o of [...group.children])if(o.isMesh){o.updateMatrix();let gg=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();gg.applyMatrix4(o.matrix);let list=sets.get(o.material)||[];if(!sets.has(o.material))sets.set(o.material,list);list.push(gg);group.remove(o)}
 for(let [m,list]of sets){let g=mergeGeometries(list,false);if(g)piece(group,g,m);else for(let q of list)piece(group,q,m)}
}
export function makeRobot(){
 let g=new T.Group(),upper=new T.Group(),head=new T.Group();g.add(upper);upper.add(head);
 let cream=physical(palette.cream,.36,.2),navy=std(palette.navy,.61,.11),gold=physical(palette.orange,.39,.16),metal=std(palette.steel,.35,.65),lens=physical(0x173642,.18,.66),shine=glow(palette.teal,.54);
 // Molded ceramic capsule body, actual component seams.
 rb(upper,navy,0,.73,0,.83,.69,.60,.17);
 rb(upper,cream,0,.92,-.015,.87,.82,.65,.19);
 rb(upper,gold,0,.64,-.005,.80,.19,.65,.076);
 // Rounded front chest display, bolt free, real enclosure.
 rb(upper,navy,0,.91,-.338,.48,.27,.08,.06);
 rb(upper,shine,0,.94,-.383,.34,.075,.019,.022,2);
 cy(upper,metal,0,1.32,0,.17,.19,.15);
 // Broad rounded dome, calm transparent-look inset visor.
 rb(head,cream,0,1.62,-.032,1.03,.73,.78,.24,3);
 rb(head,navy,0,1.61,-.408,.83,.43,.18,.135,3);
 rb(head,lens,0,1.62,-.504,.72,.34,.038,.095,3);
 for(let side of [-1,1]){
  rb(head,shine,side*.18,1.65,-.536,.125,.078,.022,.031,3);
  let cap=cy(head,gold,side*.49,1.62,-.02,.16,.16,.075,20);cap.rotation.z=Math.PI/2;
  let inner=cy(head,metal,side*.539,1.62,-.02,.092,.095,.022,18);inner.rotation.z=Math.PI/2;
 }
 cy(head,metal,.29,2.0,.05,.035,.035,.25,12);sph(head,shine,.29,2.14,.05,.062);
 // Backpack actually holds visible gathered modules.
 rb(upper,navy,0,.96,.39,.65,.65,.29,.13);
 rb(upper,gold,0,1.04,.54,.50,.47,.10,.09);
 rb(upper,navy,0,1.04,.60,.37,.30,.055,.06);
 rb(upper,shine,0,1.04,.636,.25,.12,.018,.025);
 let arms=[],legs=[];
 for(let side of [-1,1]){
  let arm=new T.Group();arm.position.set(side*.51,1.11,0);upper.add(arm);sph(arm,metal,0,0,0,.13);
  rb(arm,cream,side*.055,-.17,.006,.25,.36,.28,.088);
  sph(arm,navy,side*.07,-.36,-.015,.103);
  rb(arm,gold,side*.07,-.48,-.04,.24,.25,.24,.074);
  // Soft two-pad gripper, not a weapon.
  for(let k of [-1,1])rb(arm,navy,side*.07+k*.07,-.64,-.043,.065,.16,.15,.026,2);
  arms.push(arm);
  const leg=new T.Group();leg.position.set(side*.225,.49,0);g.add(leg);
  cy(leg,metal,0,-.12,0,.092,.095,.22,14);
  rb(leg,cream,0,-.22,0,.26,.31,.28,.078);
  rb(leg,navy,0,-.393,-.075,.35,.21,.48,.095,3);
  rb(leg,gold,0,-.352,-.14,.307,.082,.27,.04,2);legs.push(leg);
 }
 const cargo=new T.Group();cargo.position.set(0,1.03,.74);upper.add(cargo);
 for(let o of [head,upper,...arms,...legs])mergeLocal(o);return {group:g,upper,head,arms,legs,cargo,shine};
}
export function coreMesh(color=0x69d9cf,size=.33,kind=""){
 let g=new T.Group(),mat=new T.MeshPhysicalMaterial({color,metalness:.47,roughness:.20,clearcoat:.6,emissive:color,emissiveIntensity:.34,flatShading:true});
 let crystal=piece(g,kind==='sun'?new T.IcosahedronGeometry(size,0):new T.OctahedronGeometry(size,0),mat);if(kind==='leaf')crystal.scale.set(.63,1.62,.70);else if(kind==='cool')crystal.scale.set(.92,1.05,.78);else if(kind==='sun')crystal.scale.set(.93,1.18,.93);else crystal.scale.set(.78,1.36,.78);
 let collar=piece(g,new T.TorusGeometry(size*.66,.028,6,20),std(0xd9dfc7,.35,.5));collar.rotation.x=Math.PI*.5;
 return g;
}
