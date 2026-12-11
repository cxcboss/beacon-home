import{START,CONTRACTS,GATE_Z,KINDS,layoutFor,floorContact,zoneAt,segmentFloorClear,pointSegmentDistance2}from'./map.js';
import{HomeNavigation}from'./navigation.js';
export const STEP=1/120,DEPOSIT_RADIUS=1.61,MOORING_RADIUS=3.05;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const travelSpeed=weight=>Math.max(3.4,5.7/(1+.105*weight));
export function hazardState(h,time){let cyc=((time+h.phase)%6.4+6.4)%6.4;return cyc<2.4?'safe':cyc<3.35?'warn':cyc<5.2?'active':'safe'}
export class Expedition{
 constructor(contract=0){this.reset(contract)}
 reset(contract=0){this.contract=clamp(contract|0,0,CONTRACTS.length-1);this.plan=CONTRACTS[this.contract];this.layout=layoutFor(this.contract);this.player={x:START.x,z:START.z,vx:0,vz:0,angle:0,walk:0};this.time=0;this.energy=this.plan.energy;this.state='ready';this.cores=this.layout.cores.filter(x=>this.plan.coreIds.includes(x.id)).map(x=>({...x,state:'free'}));this.cargo=[];this.banked=[];this.beacon=null;this.events=[];this.depositHold=0;this.hazardAmount=0;this.warning=false;this.bumps=0;this.beaconUsed=false;this.gateAnnounced=false;this.gateHinted=false;this.contact=null;this.contactHold=0;this.contactSound=-9;this.lastFullAt=-9;this.zone='hub';this.regionSound=-9;this.nav=new HomeNavigation();this.blockedFor=0;this.goalAnnounced=false;this.lastDeposit=0}
 get weight(){return this.cargo.reduce((a,c)=>a+c.weight,0)}get carryValue(){return this.cargo.reduce((a,c)=>a+c.value,0)}get score(){return this.banked.reduce((a,c)=>a+c.value,0)}
 get bankedKinds(){return KINDS.filter(k=>this.banked.some(c=>c.type===k))}get gateOpen(){return this.contract===0||this.contract===2&&['leaf','cool'].every(k=>this.bankedKinds.includes(k))}get goalMet(){return this.score>=this.target&&this.plan.required.every(k=>this.bankedKinds.includes(k))}get allCollected(){return this.banked.length===this.cores.length}
 get homeRoute(){let r=(this.cargo.length||this.energy<35)&&!this.atHome?this.nav.route(this,START):this.layout.returnRoute(this.player.x,this.player.z),speed=travelSpeed(this.weight);return{...r,reserve:r.found===false?null:Math.ceil(r.meters*(.17+.095*this.weight+(.10+.035*this.weight)/speed)+.6)}}
 get atHome(){return dist(this.player,START)<DEPOSIT_RADIUS}get inMooring(){return dist(this.player,START)<MOORING_RADIUS}
 get target(){return this.plan.target}get canEnd(){return this.inMooring&&this.score>0&&this.cargo.length===0&&this.state==='play'}get freeCores(){return this.cores.filter(c=>c.state==='free')}
 emit(type,data={}){this.events.push({type,...data})}drain(){return this.events.splice(0)}
 collision(x,z){let f=floorContact(x,z,.49,this.layout);if(f)return f;if(!this.gateOpen&&z<GATE_Z+.72)return{kind:'gate',nx:0,nz:1,pen:GATE_Z+.72-z};
  let check=(o,r,kind)=>{let dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz);return d<r-1e-7?{kind,nx:d>1e-7?dx/d:1,nz:d>1e-7?dz/d:0,pen:r-d}:null};for(let o of this.layout.obstacles){let c=check(o,o.r+.56,'prop');if(c)return c}for(let o of this.cores){if(o.state!=='free')continue;let c=check(o,.83,'core');if(c)return c}if(this.beacon){let c=check(this.beacon,.83,'beacon');if(c)return c}return null
 }
 walkable(x,z){return !this.collision(x,z)}
 segmentWalkable(a,b){if(!segmentFloorClear(a,b,.49,this.layout)||!this.gateOpen&&Math.min(a.z,b.z)<GATE_Z+.72)return false;let hits=(o,r)=>pointSegmentDistance2(o.x,o.z,a,b)<(r-1e-7)**2;for(let o of this.layout.obstacles)if(hits(o,o.r+.56))return false;for(let c of this.cores)if(c.state==='free'&&hits(c,.83))return false;if(this.beacon&&hits(this.beacon,.83))return false;return true}

 // Full vector first, then normal-projected tangent, then legal axis slide.
 // A swept partial is the last resort; it never accepts a forbidden footprint.
 move(dt,vx,vz){let p=this.player,ox=p.x,oz=p.z,dx=vx*dt,dz=vz*dt,contact=this.collision(ox+dx,oz+dz);let ax=dx,az=dz;
  if(contact){this.bumps++;let dot=dx*contact.nx+dz*contact.nz;let tx=dx-Math.min(0,dot)*contact.nx,tz=dz-Math.min(0,dot)*contact.nz;let tryMove=(x,z)=>!this.collision(ox+x,oz+z);if((Math.abs(tx)+Math.abs(tz)>1e-8)&&tryMove(tx,tz)){ax=tx;az=tz}else{let cand=[];if(Math.abs(dx)>1e-8&&tryMove(dx,0))cand.push([dx,0]);if(Math.abs(dz)>1e-8&&tryMove(0,dz))cand.push([0,dz]);if(cand.length){cand.sort((a,b)=>b[0]*dx+b[1]*dz-a[0]*dx-a[1]*dz);[ax,az]=cand[0]}else{let lo=0,hi=1;for(let i=0;i<7;i++){let u=(lo+hi)*.5;if(tryMove(dx*u,dz*u))lo=u;else hi=u}ax=dx*lo;az=dz*lo}}
    let push=clamp(1-Math.hypot(ax,az)/Math.max(.0001,Math.hypot(dx,dz)),.24,1);this.contact={kind:contact.kind,nx:contact.nx,nz:contact.nz,push};this.contactHold=.16;if(this.time-this.contactSound>.46&&Math.hypot(vx,vz)>.6){this.contactSound=this.time;this.emit('contact',{kind:contact.kind,push})}
  }else{this.contactHold=Math.max(0,this.contactHold-dt);if(!this.contactHold)this.contact=null}
  p.x=ox+ax;p.z=oz+az;p.vx=ax/dt;p.vz=az/dt;return Math.hypot(ax,az)/dt;
 }
 deploy(){if(this.beaconUsed||this.state!=='play'||this.inMooring||this.energy<2)return false;let p=this.player,b=null;for(let i=0;i<8;i++){let a=p.angle+i*Math.PI/4,x=p.x-Math.sin(a)*1.13,z=p.z-Math.cos(a)*1.13;if(this.walkable(x,z)){b={x,z,charge:26};break}}if(!b)return false;this.beaconUsed=true;this.energy=Math.max(.01,this.energy-1);this.beacon=b;this.emit('beacon');return true}
 end(){if(!this.canEnd)return false;this.state='end';this.player.vx=this.player.vz=0;this.emit('finish',{score:this.score,success:this.goalMet});return true}
 step(dt,cmd){if(!['ready','play'].includes(this.state))return;let mag=Math.min(1,Math.hypot(cmd.x||0,cmd.z||0)),dx=mag>.015?(cmd.x||0)/Math.max(mag,Math.hypot(cmd.x||0,cmd.z||0)):0,dz=mag>.015?(cmd.z||0)/Math.max(mag,Math.hypot(cmd.x||0,cmd.z||0)):0;if(this.state==='ready'){if(mag<.09)return;this.state='play';this.emit('start')}
  this.time+=dt;let p=this.player,weight=this.weight,speed=travelSpeed(weight),blend=1-Math.exp(-dt*12),vx=p.vx+(dx*speed*mag-p.vx)*blend,vz=p.vz+(dz*speed*mag-p.vz)*blend,v=this.move(dt,vx,vz);
  if(!this.gateOpen&&!this.gateHinted&&p.z<GATE_Z+1.1&&dz<-.15&&mag>.1){this.gateHinted=true;this.emit('gate-blocked')}
  if(mag>.07||v>.18){let a=v>.18?Math.atan2(-p.vx,-p.vz):Math.atan2(-dx,-dz),e=Math.atan2(Math.sin(a-p.angle),Math.cos(a-p.angle));p.angle+=e*(1-Math.exp(-dt*13))}p.walk+=v*dt*2.15;
  this.blockedFor=mag>.15&&v<.14&&this.contact?Math.min(5,this.blockedFor+dt):Math.max(0,this.blockedFor-dt*3);
  let zone=zoneAt(p.x,p.z,this.layout);if(zone!==this.zone){this.zone=zone;if(zone!=='hub'&&this.time-this.regionSound>2){this.regionSound=this.time;this.emit('region',{zone})}}
  for(let c of this.cores){if(c.state!=='free'||dist(p,c)>=1.12)continue;if(this.weight+c.weight<=6.001){c.state='held';this.cargo.push(c);this.emit('pickup',{id:c.id,value:c.value,kind:c.type})}else if(mag>.07&&this.time-this.lastFullAt>1.5){this.lastFullAt=this.time;this.emit('full')}}
  let hazard=0;for(let h of this.layout.hazards)if(this.contract>=h.level&&dist(p,h)<h.r-.08&&hazardState(h,this.time)==='active')hazard+=4.4*this.plan.hazard;this.hazardAmount=hazard;
  let resting=this.inMooring&&!this.cargo.length&&v<.15;this.energy=Math.max(0,this.energy-dt*((resting?0:.10+.035*this.weight)+v*(.17+.095*this.weight)+hazard));
  if(this.beacon&&this.beacon.charge>0&&dist(p,this.beacon)<1.32&&this.energy<this.plan.energy){let a=Math.min(dt*12,this.beacon.charge,this.plan.energy-this.energy);this.energy+=a;this.beacon.charge-=a}
  if(this.atHome&&this.cargo.length){this.depositHold+=dt;if(this.depositHold>(this.time-this.lastDeposit<.6?.26:.22)){let c=this.cargo.shift();c.state='banked';this.banked.push(c);this.depositHold=0;this.lastDeposit=this.time;let threshold=this.goalMet&&!this.goalAnnounced;if(threshold)this.goalAnnounced=true;this.emit('deposit',{value:c.value,score:this.score,kinds:[c.type],id:c.id,slot:this.banked.length-1,threshold,last:this.cargo.length===0});if(this.contract===2&&this.gateOpen&&!this.gateAnnounced){this.gateAnnounced=true;this.emit('gate')}}}else this.depositHold=0;
  if(this.energy<20&&!this.warning){this.warning=true;this.emit('low')}if(this.energy>26)this.warning=false;
  if(this.energy<=.001){for(let c of this.cargo)c.state='lost';this.state='end';this.player.vx=this.player.vz=0;this.emit('stranded',{score:this.score,lost:this.carryValue,success:this.goalMet})}
 }
 stats(){return{contract:this.contract,state:this.state,time:this.time,energy:this.energy,score:this.score,target:this.target,goalMet:this.goalMet,gateOpen:this.gateOpen,bankedKinds:this.bankedKinds,allCollected:this.allCollected,homeRoute:this.homeRoute,weight:this.weight,held:this.cargo.map(c=>c.id),banked:this.banked.map(c=>c.id),beacon:this.beacon&&{...this.beacon},x:this.player.x,z:this.player.z,bump:this.bumps,contact:this.contact,blockedFor:this.blockedFor,mooring:this.inMooring,zone:this.zone,deep:this.layout.deep}}
}
