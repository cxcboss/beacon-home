export const TILE=2.45,W=15;
const BASE_GRID=[
 '               ','     ......    ','    ........   ','     ......    ','       ..      ',
 '  ............ ','  .... .. .... ','  ............ ','  .... .. .... ','  .... .. .... ',
 '      ....     ','      ....     ','     ......    ','     ......    ','               '
];
// Deep Observatory is physically a new ring-and-spoke station, not a skin.
// The central one-cell causeway is short but charged; two broad bypasses wrap
// around real voids. All three north approaches have actual retracting shutters.
const DUAL_GRID=BASE_GRID.map((r,j)=>j===10?"   .........   ":j===11?"     .....     ":r);
const DEEP_GRID=[
 '               ','     .....     ','    .......    ','    .. . ..    ','    .. . ..    ',
 '  .... . ....  ','  .... . ....  ','  ...........  ','  .... . ....  ','  .... . ....  ',
 '    .......    ','      ...      ','     .....     ','     .....     ','               '
];
export function tilePos(i,j){return{x:(i-7)*TILE,z:(j-7)*TILE}}
export function cellAt(x,z){return{i:Math.floor(x/TILE+7.5),j:Math.floor(z/TILE+7.5)}}
export const START=tilePos(7,12),GATE_Z=tilePos(7,4).z-TILE*.5,KINDS=['leaf','cool','sun'];
export const HARBOR=START;
const core=(id,i,j,value,weight,type)=>({id,...tilePos(i,j),value,weight,type});
const baseCores=[core('sprout1',3,9,1,1,'leaf'),core('sprout2',4,6,1,1,'leaf'),core('sprout3',2,5,1,1,'leaf'),core('cool1',11,9,2,1.5,'cool'),core('cool2',12,6,2,1.5,'cool'),core('rare1',7,2,4,3,'sun'),core('rare2',9,1,3,2.2,'sun')];
const deepCores=[core('sprout1',3,8,1,1,'leaf'),core('sprout2',4,5,1,1,'leaf'),core('sprout3',2,5,1,1,'leaf'),core('cool1',11,8,2,1.5,'cool'),core('cool2',11,5,2,1.5,'cool'),core('rare1',7,2,4,3,'sun'),core('rare2',9,1,3,2.2,'sun')];
const baseHazards=[{...tilePos(11,7),r:2.35,phase:.2,level:0},{...tilePos(7,3),r:1.92,phase:1.8,level:0}];
const deepHazards=[{...tilePos(7,5),r:1.65,phase:.25,level:2,bridge:true},{...tilePos(7,4),r:1.62,phase:2.9,level:2,bridge:true}];
const basePlants=[[2,5],[2,6],[2,8],[2,9],[5,5],[5,9]].map(([i,j])=>{let p=tilePos(i,j);return{x:p.x+(i===2?-.83:.80),z:p.z-.64}});
const baseReactors=[[13,5],[13,8],[10,5],[13,9]].map(([i,j])=>{let p=tilePos(i,j);return{x:p.x+(i===13?.78:-.72),z:p.z-.65}});
const deepPlants=[[2,6],[2,9],[5,5],[5,8]].map(([i,j])=>{let p=tilePos(i,j);return{x:p.x+(i===2?-.78:.70),z:p.z-.58}});
const deepReactors=[[12,5],[12,9],[9,5],[9,8]].map(([i,j])=>{let p=tilePos(i,j);return{x:p.x+(i===12?.72:-.70),z:p.z-.58}});
const baseProps=[{...tilePos(3,5),r:.63,kind:'planter'},{...tilePos(3,8),r:.63,kind:'planter'},{...tilePos(12,5),r:.64,kind:'coolant'},{...tilePos(12,8),r:.64,kind:'coolant'},{...tilePos(5,2),r:.65,kind:'vault'},{...tilePos(10,2),r:.65,kind:'vault'}];
const deepProps=[{...tilePos(3,5),r:.59,kind:'planter'},{...tilePos(3,9),r:.58,kind:'planter'},{...tilePos(11,6),r:.63,kind:'coolant'},{...tilePos(12,8),r:.63,kind:'coolant'},{...tilePos(4,2),r:.65,kind:'vault'},{...tilePos(10,2),r:.65,kind:'vault'}];
const baseGates=[{x:TILE*.5,width:TILE*2,z:GATE_Z}],deepGates=[{x:-TILE*2.5,width:TILE*2,z:GATE_Z},{x:0,width:TILE,z:GATE_Z},{x:TILE*2.5,width:TILE*2,z:GATE_Z}];
const homePylons=Array.from({length:4},(_,k)=>{let a=k*Math.PI/2+Math.PI/4;return{x:START.x+Math.cos(a)*1.74,z:START.z+Math.sin(a)*1.74,r:.19}});
const vault=tilePos(7,1),baseVault=[-1,1].map(sign=>({x:vault.x+sign*2.2,z:vault.z-TILE*.23,r:.60}));
function build(grid,cores,hazards,plants,reactors,props,gates,bridges,deep=false){
 let isFloor=(i,j)=>j>=0&&j<grid.length&&i>=0&&i<W&&grid[j][i]==='.';
 let eachTile=cb=>{for(let j=0;j<grid.length;j++)for(let i=0;i<W;i++)if(isFloor(i,j))cb(i,j,tilePos(i,j))};
 let gatePosts=gates.flatMap(g=>[-1,1].map(sign=>({x:g.x+sign*(g.width*.5-.05),z:g.z,r:.28})));
 let obstacles=[...gatePosts,...(deep?[]:baseVault),...homePylons,...plants.map(p=>({...p,r:.44})),...reactors.map(p=>({...p,r:.55})),...props];
 // Weighted route guide favours the physically safe outer perimeter in Deep.
 // Route estimate is real path length, not weighted risk or hidden time.
 const hc=cellAt(START.x,START.z),key=(i,j)=>i+','+j,K=key(hc.i,hc.j),score=new Map([[K,0]]),dist=new Map([[K,0]]),next=new Map(),open=[hc],done=new Set();
 function charge(i,j){return deep&&hazards.some(h=>{let p=tilePos(i,j);return Math.hypot(p.x-h.x,p.z-h.z)<h.r+.35})?3.6:1}
 while(open.length){open.sort((a,b)=>score.get(key(b.i,b.j))-score.get(key(a.i,a.j)));let p=open.pop(),pk=key(p.i,p.j);if(done.has(pk))continue;done.add(pk);for(let[di,dj]of [[1,0],[-1,0],[0,1],[0,-1]]){let i=p.i+di,j=p.j+dj,k=key(i,j);if(!isFloor(i,j))continue;let cost=score.get(pk)+charge(i,j);if(score.has(k)&&score.get(k)<=cost)continue;score.set(k,cost);dist.set(k,dist.get(pk)+1);next.set(k,p);open.push({i,j})}}
 function returnRoute(x,z){let c=cellAt(x,z),k=key(c.i,c.j),ct=tilePos(c.i,c.j),steps=dist.get(k),straight=Math.hypot(x-START.x,z-START.z);if(steps===undefined)return{meters:straight,x:START.x,z:START.z};let p=next.get(k);if(p){let v=tilePos(p.i,p.j);return{meters:Math.max(straight,Math.max(0,steps*TILE+Math.hypot(x-ct.x,z-ct.z)-TILE*.5)),x:v.x,z:v.z}}return{meters:straight,x:START.x,z:START.z}}
 return{grid,cores,hazards,plants,reactors,props,gates,bridges,obstacles,isFloor,eachTile,returnRoute,deep};
}
const BASE=build(BASE_GRID,baseCores,baseHazards,basePlants,baseReactors,baseProps,baseGates,[[6,5],[9,5]]),DUAL=build(DUAL_GRID,baseCores,baseHazards,basePlants,baseReactors,baseProps,baseGates,[[3,10],[4,10],[5,10],[10,10],[11,10]]),DEEP=build(DEEP_GRID,deepCores,deepHazards,deepPlants,deepReactors,deepProps,deepGates,[[7,4],[7,5],[7,6]],true);
export const LAYOUTS=[BASE,DUAL,DEEP];
export const layoutFor=c=>LAYOUTS[Math.max(0,Math.min(2,c|0))];
// Exact circular footprint against rectangular voids. V3's radius .49 is
// larger than V2's .46 sample radius; the old square corners could wedge at a
// legal curved corner. Contact normal permits physically valid tangent slide.
export function floorContact(x,z,r=.49,layout=BASE){let c=cellAt(x,z),best=null;for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){let i=c.i+di,j=c.j+dj;if(layout.isFloor(i,j))continue;let p=tilePos(i,j),h=TILE*.5,qx=Math.max(p.x-h,Math.min(x,p.x+h)),qz=Math.max(p.z-h,Math.min(z,p.z+h)),dx=x-qx,dz=z-qz,d=Math.hypot(dx,dz);if(d>=r-1e-7)continue;let nx,nz;if(d>1e-7){nx=dx/d;nz=dz/d}else{let edges=[{v:x-(p.x-h),nx:-1,nz:0},{v:p.x+h-x,nx:1,nz:0},{v:z-(p.z-h),nx:0,nz:-1},{v:p.z+h-z,nx:0,nz:1}].sort((a,b)=>a.v-b.v);nx=edges[0].nx;nz=edges[0].nz;}let pen=r-d;if(!best||pen>best.pen)best={kind:'edge',nx,nz,pen}}
 return best;
}
// Segment clearance uses exactly the same circular footprint against each
// rectangular void. The distance between two closed convex polygons (here
// a segment and a rectangle) is determined by intersection, endpoint-to-
// rectangle or corner-to-segment, so no tiny tangent chord is skipped.
export function pointSegmentDistance2(x,z,a,b){let dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/d)):0;return (x-a.x-dx*t)**2+(z-a.z-dz*t)**2}
function rectHit(a,b,l,r,t,u){let low=0,high=1;for(let [x,d,lo,hi] of [[a.x,b.x-a.x,l,r],[a.z,b.z-a.z,t,u]]){if(Math.abs(d)<1e-12){if(x<lo||x>hi)return false;continue}let f=(lo-x)/d,g=(hi-x)/d;low=Math.max(low,Math.min(f,g));high=Math.min(high,Math.max(f,g));if(low>high)return false}return true}
export function segmentFloorClear(a,b,r=.49,layout=BASE){let lo=cellAt(Math.min(a.x,b.x)-r,Math.min(a.z,b.z)-r),hi=cellAt(Math.max(a.x,b.x)+r,Math.max(a.z,b.z)+r),rr=(r-1e-7)**2;
 for(let j=lo.j;j<=hi.j;j++)for(let i=lo.i;i<=hi.i;i++){if(layout.isFloor(i,j))continue;let p=tilePos(i,j),h=TILE*.5,l=p.x-h,q=p.x+h,t=p.z-h,u=p.z+h;if(rectHit(a,b,l,q,t,u))return false;for(let x of [l,q])for(let z of [t,u])if(pointSegmentDistance2(x,z,a,b)<rr)return false;for(let v of [a,b]){let x=v.x-Math.max(l,Math.min(q,v.x)),z=v.z-Math.max(t,Math.min(u,v.z));if(x*x+z*z<rr)return false}}
 return true
}
export function canWalk(x,z,r=.49,layout=BASE){return !floorContact(x,z,r,layout)}
export function zoneAt(x,z,layout=BASE){if(z<GATE_Z-1)return 'sun';if(x<-5.6&&z<8)return 'leaf';if(x>5.6&&z<8)return 'cool';if(layout.deep&&Math.abs(x)<1.25&&z<-1.3)return 'relay';return 'hub'}
export const CONTRACTS=[
 {name:'初航',target:4,energy:100,hazard:.8,required:[],reserve:50,coreIds:['sprout1','sprout2','sprout3','cool1','cool2','rare1']},
 {name:'双核',target:5,energy:90,hazard:1,required:['leaf','cool'],reserve:48,coreIds:['sprout1','sprout2','sprout3','cool1','cool2']},
 {name:'深境',target:10,energy:84,hazard:1.35,required:['leaf','cool','sun'],reserve:11,coreIds:['sprout1','sprout2','sprout3','cool1','cool2','rare1','rare2']}
];
// Compatibility exports for the V2-shaped first two contracts and authored tests.
export const GRID=BASE.grid,CORES=BASE.cores,HAZARDS=BASE.hazards,STATIC_OBSTACLES=BASE.obstacles,BRIDGE_CELLS=BASE.bridges,PLANT_LOCATIONS=BASE.plants,REACTOR_LOCATIONS=BASE.reactors,EXTRA_PROPS=BASE.props;
export const isFloor=BASE.isFloor,eachTile=BASE.eachTile,returnRoute=BASE.returnRoute;
