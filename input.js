const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class Input{
 constructor(root){this.root=root;this.pad=root.querySelector('#pad');this.thumb=root.querySelector('#thumb');this.world=root.querySelector('#world');this.id=null;this.screen={x:0,y:0};this.keys=new Set();
  for(let el of [this.pad,this.world])el.addEventListener('pointerdown',e=>{if(this.id!==null||e.button>0)return;this.id=e.pointerId;this.origin={x:e.clientX,y:e.clientY};try{el.setPointerCapture(e.pointerId)}catch{}this.pad.classList.add('pressed');this.onGesture?.();e.preventDefault()});
  root.addEventListener('pointermove',e=>{if(e.pointerId!==this.id)return;let dx=e.clientX-this.origin.x,dy=e.clientY-this.origin.y,l=Math.hypot(dx,dy),a=clamp((l-4)/43,0,1);this.screen={x:l?dx/l*a:0,y:l?dy/l*a:0};this.thumb.style.transform='translate('+this.screen.x*24+'px,'+this.screen.y*24+'px)';e.preventDefault()});
  for(let k of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(k,e=>{if(e.pointerId===this.id)this.clear()});
  window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){this.keys.add(e.code);this.onGesture?.();e.preventDefault()}});
  window.addEventListener('keyup',e=>this.keys.delete(e.code));window.addEventListener('blur',()=>this.clear());document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear()});
 }
 clear(){this.id=null;this.screen={x:0,y:0};this.keys.clear();this.pad.classList.remove('pressed');this.thumb.style.transform='translate(0,0)'}
 sample(){let k=this.keys,x=this.screen.x,y=this.screen.y;if(k.size){x=Number(k.has('ArrowRight')||k.has('KeyD'))-Number(k.has('ArrowLeft')||k.has('KeyA'));y=Number(k.has('ArrowDown')||k.has('KeyS'))-Number(k.has('ArrowUp')||k.has('KeyW'))}
  let n=Math.max(1,Math.hypot(x,y));x/=n;y/=n;let q=13.9,d=4.25,l=Math.hypot(q,d);return{x:(q*x+d*y)/l,z:(-d*x+q*y)/l}}
}
