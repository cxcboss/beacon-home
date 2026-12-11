// A conservative clearance field generated from the *same* collision function
// that resolves each actual player step. Never steers or moves the robot.
const H=.6125,HALF=55,MAX=HALF*HALF,OFFSET=(HALF-1)/2;
const coord=n=>({x:(n%HALF-OFFSET)*H,z:(Math.floor(n/HALF)-OFFSET)*H});
const id=(i,j)=>j*HALF+i,inside=(i,j)=>i>=0&&j>=0&&i<HALF&&j<HALF;
const dirs=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[-1,-1],[1,-1]];
function clearSegment(s,a,b){return s.segmentWalkable(a,b)}
class Heap{
 constructor(){this.a=[]}
 push(k,v){let a=this.a,i=a.length;a.push([k,v]);while(i){let p=(i-1)>>1;if(a[p][1]<=v)break;a[i]=a[p];i=p}a[i]=[k,v]}
 pop(){let a=this.a,r=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1][1]<a[c][1])c++;if(a[c][1]>=last[1])break;a[i]=a[c];i=c}a[i]=last}return r}
}
const hazardCost=(s,p)=>s.layout.hazards.some(h=>s.contract>=h.level&&Math.hypot(p.x-h.x,p.z-h.z)<h.r+.25)?(s.layout.deep?3.9:2.2):1;
export class HomeNavigation{
 constructor(){this.key='';this.lastKey='';this.last=null;this.builds=0}
 build(s,start){
  let mask=new Uint8Array(MAX),score=new Float64Array(MAX).fill(Infinity),length=new Float64Array(MAX).fill(Infinity),next=new Int32Array(MAX).fill(-1),heap=new Heap();
  for(let n=0;n<MAX;n++){const p=coord(n);if(!s.collision(p.x,p.z))mask[n]=1}
  for(let n=0;n<MAX;n++){if(!mask[n])continue;let p=coord(n),d=Math.hypot(p.x-start.x,p.z-start.z);if(d<=1.32){score[n]=length[n]=0;heap.push(n,0)}}
  while(heap.a.length){let [k,c]=heap.pop();if(c!==score[k])continue;let i=k%HALF,j=Math.floor(k/HALF),a=coord(k);
   for(let [di,dj] of dirs){let x=i+di,z=j+dj;if(!inside(x,z))continue;let n=id(x,z);if(!mask[n])continue;let b=coord(n),d=H*Math.hypot(di,dj),nc=c+d*hazardCost(s,b);if(nc+1e-8>=score[n]||!clearSegment(s,a,b))continue;score[n]=nc;length[n]=length[k]+d;next[n]=k;heap.push(n,nc)}
  }this.mask=mask;this.score=score;this.length=length;this.next=next;this.builds++;this.lastKey='';
 }
 route(s,start){
  let key=[s.contract,s.gateOpen,s.freeCores.map(c=>c.id).join('.'),s.beacon?Math.round(s.beacon.x*100)+':'+Math.round(s.beacon.z*100):'-'].join('/');
  if(key!==this.key){this.key=key;this.build(s,start)}
  let p=s.player,i=Math.round(p.x/H+OFFSET),j=Math.round(p.z/H+OFFSET),local=[i,j,Math.round(p.x*8),Math.round(p.z*8)].join(',');
  if(this.lastKey===local&&this.last&&(!this.last.points.length||clearSegment(s,p,this.last.points[0])))return this.last;
  let k=-1,cost=Infinity;for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){if(!inside(i+dx,j+dz))continue;let n=id(i+dx,j+dz),q=coord(n),d=Math.hypot(q.x-p.x,q.z-p.z),v=this.score[n]+d;if(v<cost&&Number.isFinite(v)&&clearSegment(s,p,q)){k=n;cost=v}}
  let path=[],meters=0,prev=p;
  if(k>=0){for(let z=k,count=0;z>=0&&count<MAX;z=this.next[z],count++){let q=coord(z),d=Math.hypot(prev.x-q.x,prev.z-q.z);if(d>.06){meters+=d;path.push(q);prev=q}}}
  // Only show the longest actually traversable local line, preserving corners.
  // Shorten no risk-bearing path: the graph remains weighted to safe bridge.
  let points=[],origin=p,at=0;
  while(at<path.length&&points.length<5){let last=at;for(let j=at+1;j<Math.min(path.length,at+9);j++){if(Math.hypot(path[j].x-origin.x,path[j].z-origin.z)>3.0||!clearSegment(s,origin,path[j]))break; // no diagonal shortcut through active pulse zone
    if(hazardCost(s,path[j])>hazardCost(s,path[at]))break;
    last=j}
   let next=path[last];points.push(next);origin=next;at=last+1}
  let result={meters,points,path,found:k>=0,x:points[0]?.x??p.x,z:points[0]?.z??p.z};
  this.lastKey=local;this.last=result;return result;
 }
}
