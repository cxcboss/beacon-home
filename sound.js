// Original succinct tactile, servo and crystallized chime cues.
const MUTE_KEY='beaconHomeAudioMutedV1',SESSION_FALLBACK=MUTE_KEY+':fallback';
function readMuted(){
 // A session value exists only when the last durable write failed.
 try{let v=sessionStorage.getItem(SESSION_FALLBACK);if(v==='1'||v==='0')return v==='1'}catch{}
 try{return localStorage.getItem(MUTE_KEY)==='1'}catch{return true} // unavailable storage: avoid unexpected sound
}
function rememberMuted(v){
 let value=v?'1':'0',durable=false;
 try{localStorage.setItem(MUTE_KEY,value);durable=true}catch{}
 try{if(durable)sessionStorage.removeItem(SESSION_FALLBACK);else sessionStorage.setItem(SESSION_FALLBACK,value)}catch{}
}
export class Sound{
 constructor(){this.context=null;this.muted=readMuted();this.lastStep=-1;this.pending=[];this.lastFootTime=-9;this.lastTime=-1}
 unlock(){const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return;if(!this.context){let c=this.context=new AC({latencyHint:'interactive'});this.master=c.createGain();this.master.gain.value=this.muted?0:.66;let comp=c.createDynamicsCompressor();comp.threshold.value=-20;comp.ratio.value=3;this.master.connect(comp).connect(c.destination);
  let buf=c.createBuffer(1,c.sampleRate*.2,c.sampleRate),a=buf.getChannelData(0),seed=81927;for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=seed/2147483648-1}this.noise=buf;c.addEventListener('statechange',()=>this.flush())}
  if(this.context.state!=='running')this.context.resume().then(()=>this.flush()).catch(()=>{});else this.flush()}
 flush(){if(!this.context||this.context.state!=='running'||this.muted)return;for(let q of this.pending.splice(0))if(performance.now()-q.at<1000)this.event(q.e)}
 mute(v){this.muted=v;rememberMuted(v);if(v)this.pending=[];if(this.context)this.master.gain.setTargetAtTime(v?0:.66,this.context.currentTime,.018)}
 tone(f,end,dur,gain,delay=0,type='sine'){let c=this.context;if(!c||this.muted||c.state!=='running')return;let t=c.currentTime+.006+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(this.master);o.start(t);o.stop(t+dur+.02);o.onended=()=>{o.disconnect();g.disconnect()}}
 rustle(dur=.09,gain=.04){let c=this.context;if(!c||this.muted||c.state!=='running')return;let t=c.currentTime+.006,n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=this.noise;f.type='bandpass';f.frequency.value=870;f.Q.value=.72;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.014);g.gain.exponentialRampToValueAtTime(.0001,t+dur);n.connect(f).connect(g).connect(this.master);n.start(t);n.stop(t+dur+.01);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect()}}
 frame(s){if(s.time<this.lastTime){this.lastStep=-1;this.lastFootTime=-9}this.lastTime=s.time;let v=Math.hypot(s.player.vx,s.player.vz),step=Math.floor(s.player.walk/(Math.PI*1.35));if(s.state==='play'&&v>1.2&&step!==this.lastStep){this.lastStep=step;let gap=s.time-this.lastFootTime;if(gap>.20){this.lastFootTime=s.time;let k=(step%3+3)%3;this.rustle(.06+.012*k,.012+k*.003);this.tone(145+17*k,95+8*k,.065,.013)}}}
 event(e){if(!this.context||this.muted)return;if(this.context.state!=='running'){if(this.pending.length<5)this.pending.push({e,at:performance.now()});return}
  switch(e.type){case'full':this.tone(185,145,.15,.022);break;case'contact':if(e.kind!=='core')this.tone(115,81,.075,.013);break;case'region':{let f={leaf:[494,659],cool:[293,392],sun:[392,588],relay:[196,294]}[e.zone];if(f){this.tone(f[0],f[0],.38,.021,0);this.tone(f[1],f[1],.48,.018,.16)}break;}case'start':this.tone(286,428,.20,.065);break;case'pickup':{let f=e.kind==='sun'?660:e.kind==='cool'?524:392;this.rustle(.12,.045);this.tone(f,f,.30,.08);this.tone(f*1.5,f*1.5,.36,.065,.07);break}case'deposit':{let f={leaf:392,cool:494,sun:659}[e.kinds[0]]||440;this.tone(f,f,.18,.074);this.tone(f*1.5,f*1.5,.23,.048,.055);if(e.threshold)[523,659,784,1047].forEach((a,i)=>this.tone(a,a,.45,.061,.16+i*.07));break}case'gate':[196,294,392,588].forEach((f,i)=>this.tone(f,f,.42,.055,i*.08,'triangle'));break;case'beacon':this.tone(220,500,.22,.072,0,'triangle');this.tone(660,660,.3,.065,.14);break;case'low':this.tone(246,179,.23,.052,0,'triangle');this.tone(195,146,.24,.052,.27,'triangle');break;case'finish':[392,523,660].forEach((f,i)=>this.tone(f,f,.55,.073,i*.11));break;case'stranded':this.tone(220,110,.43,.065);break}}
}
