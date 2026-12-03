(()=>{
const game=document.querySelector('#game'),ball=document.querySelector('#ball'),hoop=document.querySelector('#hoop'),board=document.querySelector('#board'),net=document.querySelector('#net'),clock=document.querySelector('#clock'),points=document.querySelector('#points'),hint=document.querySelector('#game-hint'),toggle=document.querySelector('#game-toggle');
const media=matchMedia('(max-width:850px) and (pointer:coarse)');
const segs=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const paths=['M4 2H24L27 5L24 8H4L1 5Z','M25 9L28 6V26L25 29L22 26V12Z','M25 31L28 34V54L25 57L22 54V34Z','M4 55H24L27 58L24 61H4L1 58Z','M1 34L4 31L7 34V54L4 57L1 54Z','M1 9L4 6L7 9V26L4 29L1 26Z','M4 28H24L27 31L24 34H4L1 31Z'];
function digits(el,n){const s=String(Math.min(99,n)).padStart(2,'0');if(el.dataset.value===s)return;el.dataset.value=s;el.setAttribute('aria-label',s);el.innerHTML=[...s].map(d=>`<svg viewBox="0 0 29 63" aria-hidden="true">${paths.map((p,i)=>`<path d="${p}" fill="currentColor" opacity="${segs[+d].includes('abcdefg'[i])?1:.10}"/>`).join('')}</svg>`).join('');}
let x,y,vx=0,vy=0,angle=0,spin=0,score=0,streak=0,deadline=0,ending=0,mode='ready',pointer=null,samples=[],shotAt=0,last=0,enabled=true,scored=false;
const size=()=>ball.offsetWidth||44;
function home(){const r=hoop.getBoundingClientRect();x=Math.max(size()/2,r.left-size()*1.1);y=Math.max(size()/2,r.top-size()*.65);vx=vy=0;angle=0;mode='ready';pointer=null;paint();}
function paint(){ball.style.transform=`translate(${x-size()/2}px,${y-size()/2}px) rotate(${angle}deg)`;ball.classList.toggle('hot',streak>=3);}
function reset(){score=streak=deadline=ending=0;points.classList.remove('flash');board.classList.remove('hit');digits(clock,15);digits(points,0);hint.hidden=false;home();}
function animate(el,cls){el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);}
function basket(){if(scored||ending)return;scored=true;score++;streak++;digits(points,score);animate(board,'hit');animate(net,'swish');}
function finish(now){ending=now+2500;deadline=0;mode='ended';pointer=null;digits(clock,0);animate(points,'flash');}
function release(e){if(pointer!==e.pointerId||mode!=='drag')return;const now=performance.now();samples.push({x:e.clientX,y:e.clientY,t:now});const a=samples.find(s=>now-s.t<=120)||samples[0],dt=Math.max(.016,(now-a.t)/1000);vx=(e.clientX-a.x)/dt;vy=(e.clientY-a.y)/dt;pointer=null;if(Math.hypot(vx,vy)<80){home();return;}const speed=Math.hypot(vx,vy),cap=1500;if(speed>cap){vx*=cap/speed;vy*=cap/speed;}spin=vx*.7+180;mode='flight';shotAt=now;scored=false;if(!deadline){deadline=now+15000;hint.hidden=true;}}
ball.addEventListener('pointerdown',e=>{if((mode!=='ready'&&mode!=='flight')||ending)return;if(mode==='flight'&&!scored)streak=0;e.preventDefault();pointer=e.pointerId;ball.setPointerCapture(pointer);mode='drag';samples=[{x:e.clientX,y:e.clientY,t:performance.now()}];});
ball.addEventListener('pointermove',e=>{if(pointer!==e.pointerId||mode!=='drag')return;const now=performance.now();x=e.clientX;y=e.clientY;samples.push({x,y,t:now});samples=samples.filter(s=>now-s.t<=150);paint();});
ball.addEventListener('pointerup',release);ball.addEventListener('pointercancel',()=>{if(mode==='drag')home();});
// Fixed small physics steps prevent fast shots tunneling through the rim.
function collide(cx,cy,cr){
 const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy),limit=size()/2+cr;
 if(d>=limit)return;
 const nx=d>0.001?dx/d:0,ny=d>0.001?dy/d:-1;
 x=cx+nx*(limit+.05);y=cy+ny*(limit+.05);
 const normal=vx*nx+vy*ny;
 if(normal<0){vx-=1.68*normal*nx;vy-=1.68*normal*ny;
 const tangent=-vx*ny+vy*nx;spin+=tangent*.45;}
}
function physics(dt){
 const rad=size()/2,w=game.clientWidth,h=game.clientHeight;
 const r=hoop.getBoundingClientRect(),rimY=r.top+r.height*.12,left=r.left+r.width*.04,right=r.left+r.width*.60;
 const ox=x,oy=y;
 vy+=1050*dt;vx*=Math.exp(-.12*dt);vy*=Math.exp(-.12*dt);
 x+=vx*dt;y+=vy*dt;angle+=spin*dt;
 if(x<rad){x=rad;if(vx<0){vx*=-.78;spin+=vy*.25;}}
 if(x>w-rad){x=w-rad;if(vx>0){vx*=-.78;spin-=vy*.25;}}
 if(y<rad){y=rad;if(vy<0)vy*=-.65;}
 if(y>h-rad){y=h-rad;if(vy>0){vy*=-.67;vx*=.85;spin=vx/rad*180/Math.PI;}}
 // The front and rear rim edges are solid; the opening remains passable.
 const edge=Math.max(2,r.width*.022);
 collide(left,rimY,edge);collide(right,rimY,edge);
 if(!scored&&vy>0&&oy<rimY&&y>=rimY){
 const cross=ox+(x-ox)*(rimY-oy)/(y-oy);
 if(cross>left+rad+edge-.5&&cross<right-rad-edge+.5){basket();vx*=.65;}
 }
}
function frame(now){
 const dt=Math.min(.05,(now-last)/1000||0);last=now;
 if(enabled&&media.matches){
 if(deadline){digits(clock,Math.max(0,Math.ceil((deadline-now)/1000)));if(now>=deadline)finish(now);}
 if(ending&&now>=ending)reset();
 if(mode==='flight'){
 const steps=Math.max(1,Math.ceil(dt*240));for(let i=0;i<steps;i++)physics(dt/steps);
 const r=hoop.getBoundingClientRect();
 if((scored&&y>r.bottom+size()*.3)||now-shotAt>4500||(y>=game.clientHeight-size()/2-.1&&Math.abs(vy)<65&&Math.abs(vx)<45)){
 if(!scored)streak=0;home();}else paint();
 }}requestAnimationFrame(frame);
}
toggle.addEventListener('click',()=>{enabled=!enabled;game.hidden=!enabled;toggle.textContent=enabled?'Hide game':'Play basketball';if(enabled)reset();else{deadline=ending=0;mode='ready';pointer=null;}});window.addEventListener('resize',()=>{if(mode==='ready')home();});media.addEventListener('change',reset);reset();requestAnimationFrame(frame);
})();
