'use strict';
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const list = (s, root = document) => [...root.querySelectorAll(s)];
  const root = document.documentElement;
  const rtl = () => root.dir === 'rtl';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer:fine) and (hover:hover)');
  const clamp = (x, lo=0, hi=1) => Math.min(hi, Math.max(lo, x));
  const lerp = (a,b,t) => a+(b-a)*t;
  const ease = x => x*x*(3-2*x);
  const raf = requestAnimationFrame;
  const hero = $('.hero'), greeting = $('.hello'), photo = $('.portrait');
  const halo = $('.halo'), doodles = $('.inkwork'), swash = $('.swash');
  const pen = $('.hero-pen'), replay = $('.replay'), canvas = $('.drawing');
  const swipes = list('path',swash);
  const flourishes=list('g[filter] path',doodles).filter(path=>!path.hasAttribute('fill')&&!path.hasAttribute('stroke-dasharray'));
  for(const path of flourishes){
    path.setAttribute('pathLength','1');
    path.style.strokeDasharray='1';
  }
  const shouldStart = root.classList.contains('sketching');
  root.classList.add('motion');
  function writeAt(el,x,y,tilt,size){
    el.style.transform = 'translate3d('+(x-1)+'px,'+(y-16)+'px,0) rotate('+tilt+'deg) scale('+size+')';
  }

  // Extract fine ink contours from the transparent portrait once. Some browsers
  // restrict pixel reads on file URLs, so keep a tinted silhouette as fallback.
  let outline, color, left, right, frame=0, ticket=0;
  function buildSketch(){
    if (outline) return;
    const w=648, h=810;
    canvas.width=w; canvas.height=h;
    color=document.createElement('canvas');
    color.width=w; color.height=h;
    const src=color.getContext('2d');
    src.drawImage(photo,0,0,w,h);
    outline=color.cloneNode(false);
    const ctx=outline.getContext('2d');
    left=new Float32Array(h).fill(.08*w);
    right=new Float32Array(h).fill(.92*w);
    let raw;
    try { raw=src.getImageData(0,0,w,h).data; }
    catch {
      ctx.drawImage(color,0,0);
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle='#f36a3644'; ctx.fillRect(0,0,w,h);
      return;
    }
    const tones=new Float32Array(w*h);
    const edge=ctx.createImageData(w,h);
    for (let y=0;y<h;y++){
      let a=w,b=0;
      for (let x=0;x<w;x++){
        const i=y*w+x,k=4*i,alpha=raw[k+3]/255;
        tones[i]=(255-(raw[k]*.22+raw[k+1]*.67+raw[k+2]*.11))*alpha;
        if (alpha>.4){a=Math.min(a,x); b=x;}
      }
      if (b>a) {left[y]=Math.max(0,a-5);right[y]=Math.min(w,b+5);}
      else if (y<h*.15) {left[y]=w*.42;right[y]=w*.58;}
    }
    for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){
      const i=y*w+x,k=4*i;
      const grad=Math.abs(tones[i-1]-tones[i+1])+Math.abs(tones[i-w]-tones[i+w]);
      edge.data[k]=231;edge.data[k+1]=88;edge.data[k+2]=34;
      edge.data[k+3]=Math.min(218,Math.max(0,grad-9)*.92+tones[i]*.09);
    }
    ctx.putImageData(edge,0,0);
  }
  // Each pass zigzags along the changing width of the shoulders, head and arms.
  // A rough edge below the tip keeps the individual diagonal strokes visible.
  function sweep(t,paint){
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
    const n=paint ? 12 : 15,q=t*n,row=Math.floor(q),u=q-row,sign=row%2?-1:1;
    const y=clamp(h*(q-.22)/(n-.7),0,h-1);
    let l=0,r=0;
    for(let i=-36;i<=36;i+=4){const p=clamp(Math.round(y)+i,0,h-1);l+=left[p];r+=right[p];}
    l/=19;r/=19;
    const xx=lerp(l,r,.5-.49*Math.cos(q*Math.PI));
    ctx.clearRect(0,0,w,h);
    if(paint)ctx.drawImage(outline,0,0);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(0,0);
    for(let x=0;x<=w;x+=2){
      const side=(x-xx)*sign/Math.max(r-l,135);
      const ripple=4*Math.sin(x*.48)+1.8*Math.sin(x*2.44)+3*Math.cos(x*.061);
      ctx.lineTo(x,y+(side*.42-.50*Math.tanh(side*31)*Math.sin(u*Math.PI))*h/n+ripple);
    }
    ctx.lineTo(w,0);ctx.closePath();ctx.clip();
    ctx.drawImage(paint?color:outline,0,0);ctx.restore();
    return [xx/w,y/h,Math.sin(q*Math.PI)];
  }
  function finish(){
    ticket++;
    cancelAnimationFrame(frame);
    root.classList.remove('sketching');
    for(const item of [greeting,doodles,halo,pen,replay,photo,...swipes]){
      for(const prop of ['clip-path','opacity','visibility','stroke-dashoffset'])item.style.removeProperty(prop);
    }
    for(const path of flourishes)path.style.strokeDashoffset=0;
    pen.style.removeProperty('transform');
    replay.disabled=false;
  }
  async function drawIntro(){
    finish();
    if(reduced.matches||scrollY>hero.offsetHeight*.55)return;
    const token=ticket;
    root.classList.add('sketching');
    replay.disabled=true;
    canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);
    for (const el of [halo,doodles,photo])el.style.translate='0px 0px';
    try{
      await Promise.race([
        Promise.all([photo.decode(),document.fonts.ready]),
        new Promise((_,reject)=>setTimeout(reject,3500))
      ]);
      if (token!==ticket)return;
      buildSketch();
      const box=hero.getBoundingClientRect();
      const local=el=>{const b=el.getBoundingClientRect();return {x:b.left-box.left,y:b.top-box.top,w:b.width,h:b.height}};
      const a=local(greeting),b=local(swash),p=local(canvas),end=local(replay);
      const s=rtl()?-1:1, narrow=innerWidth<=760, scale=clamp(box.width/980,.52,1);
      const at=(rect,u,v)=>[rect.x+rect.w*(s>0?u:1-u),rect.y+rect.h*v];
      const start=at(a,0,.72), lineEnd=at(a,1,.66), under=at(b,0,.73), last=at(b,1,.50);
      const head=[p.x+p.w*.47,p.y+5], landing=at(end,.23,.02);
      const fly=(from,to,t,lift)=>{
        const u=ease(t);
        return [lerp(from[0],to[0],u),lerp(from[1],to[1],u)-lift*Math.sin(Math.PI*u)];
      };
      let origin,tail=head;
      pen.style.visibility='visible';
      function animate(now){
        try{
          if(token!==ticket)return;
          origin??=now;
          const elapsed=now-origin, part=(a,b)=>clamp((elapsed-a)/(b-a));
          const ink=part(180,1190), mark=part(1610,2100), fill=part(4670,6500);

          let xy,angle=-47,size=scale;
          greeting.style.opacity='1';
          greeting.style.clipPath='inset(-20% '+(s===1?(1-ink)*102:0)+'% -20% '+(s===1?0:(1-ink)*102)+'%)';
          for(const piece of swipes)piece.style.strokeDashoffset=1-mark;
          photo.style.opacity=.055+.945*part(6400,6660);
          halo.style.opacity=part(4170,4950);
          halo.style.clipPath='circle('+(73*ease(part(4170,5940)))+'% at 51% 52%)';
          doodles.style.opacity=part(4700,5450);
          doodles.style.clipPath='inset(0 0 '+(100-100*part(4670,6300))+'% 0)';
          flourishes.forEach((path,i)=>{path.style.strokeDashoffset=1-part(4600+i*98,5300+i*98);});
          if (elapsed<180){
            xy=fly([start[0]-60*s,start[1]+27],start,part(0,180),7);
          } else if (elapsed<1190){
            const u=ink+.005*Math.sin(ink*82);
            xy=at(a,u,.68+.13*Math.sin(ink*94)+.06*Math.sin(ink*43)-.06*ink);
            angle+=4*Math.sin(ink*56);
          } else if(elapsed<1610){
            xy=fly(lineEnd,under,part(1190,1610),18);
            angle+=18*Math.sin(part(1190,1610)*Math.PI);
          } else if(elapsed<2100){
            xy=at(b,mark,.72-.33*Math.sin(mark*2.48));angle+=mark*6;
          } else if(elapsed<2670){
            xy=fly(last,head,part(2100,2670),narrow?31:72);
            angle+=21*Math.sin(part(2100,2670)*Math.PI);
          } else if(elapsed<4320 || (elapsed>=4670&&elapsed<6500)){
            const paint=elapsed>=4670;
            const [x,y,speed]=sweep(paint?fill:part(2670,4320),paint);
            xy=tail=[p.x+x*p.w,p.y+y*p.h];angle+=speed*6;
          } else if(elapsed<4670){
            const u=part(4320,4670);
            xy=fly(tail,head,u,35);xy[0]-=Math.sin(u*Math.PI)*p.w*.29*s;
            angle-=23*Math.sin(Math.PI*u);
          } else if(elapsed<7070){
            const u=part(6500,7070);
            xy=fly(tail,landing,u,69);
            size=lerp(scale,narrow ? .45 : .68,ease(u));angle=lerp(-47,narrow?-55:-50,ease(u));
            replay.style.opacity=part(6930,7070);
          }else{finish();return;}
          if (narrow)size*=1-.18*Math.max(0,1-((s===1?box.width-xy[0]:xy[0])/85));
          writeAt(pen,xy[0],xy[1],s===1?angle:-180-angle,size);
          frame=raf(animate);
        }catch{finish();}
      }
      frame=raf(animate);
    }catch{if(token===ticket)finish();}
  }
  replay.addEventListener('click',drawIntro);
  document.addEventListener('keydown',e=>{
    if(root.classList.contains('sketching')&&['Escape','Tab'].includes(e.key))finish();
  });
  if(shouldStart)drawIntro();
  else finish();

  // The path is in notebook coordinates. Each 100 units is one stop.
  const story=$('#story'), scene=$('.scene'), world=$('.world'), storyPen=$('.story-pen');
  const steps=$('.steps'), foot=$('.story-foot'), stations=list('.station'), chapters=list('.chapter');
  const route=$('.route path'), step=$('.step b'), jobs=$('.jobs'), siteHeader=$('.site-header');
  const dots=chapters.map((chapter,i)=>{
    const dot=document.createElement('button');
    dot.type='button';
    dot.addEventListener('click',()=>goToStep(i));
    steps.append(dot);
    return dot;
  });
  const points=[[-55,0],[0,0],[100,0],[200,0],[300,0],[333,0],[347,6],[351,20],[351,119],[354,132],[370,140],[400,140],[433,140],[449,132],[451,115],[451,18],[456,5],[469,0],[500,0],[539,0]];
  const segment=[0];
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[c,d]=points[i];
    segment.push(segment[i-1]+Math.hypot(c-a,d-b));
  }
  const length=segment.at(-1);
  // Slight pressure variation in the line on the page.
  let d='M-55 0';
  for(let i=1;i<points.length;i++){
    const [x1,y1]=points[i-1],[x2,y2]=points[i];
    const count=Math.ceil((segment[i]-segment[i-1])/4);
    for(let j=1;j<=count;j++){
      const t=j/count,wiggle=.33*Math.sin(i*13+j)*Math.sin(t*Math.PI);
      d+=' L'+(lerp(x1,x2,t)+wiggle).toFixed(2)+' '+(lerp(y1,y2,t)+wiggle*.82).toFixed(2);
    }
  }
  route.setAttribute('d',d);
  const inkLength=route.getTotalLength();
  route.style.strokeDasharray=inkLength;
  const progressAt=[0,.20,.38,.56,.76,.95];
  const ends=[1,2,3,4,11,18].map(i=>segment[i]);
  for(const el of list('.sign')){
    const up=el.classList.contains('rising');
    const curve=up?'M8 73 34 70 49 74 78 54 88 56 121 26 139 33 167 9':'M8 14 30 12 51 19 69 11 90 41 105 42 128 66 158 73';
    const head=up?'M144 10 167 9 166 29':'M141 52 158 73 135 82';
    el.innerHTML='<svg viewBox="0 0 182 96" fill="none" stroke-linejoin="round" stroke-linecap="round"><path stroke="#18213f" stroke-width="2.5" d="M1 3V91H177"/><path pathLength="1" stroke-dasharray="1" stroke="#fc652d" stroke-width="8" d="'+curve+' '+head+'"/></svg>';
  }
  const decline=$('.falling svg path:last-child'), rise=$('.rising svg path:last-child');
  let w,h,unit,ground,available,active=-1;
  function goToStep(i){
    const top=story.getBoundingClientRect().top+scrollY;
    window.scrollTo({top:top+available*progressAt[i],behavior:'smooth'});
  }
  $('.walk').addEventListener('click',event=>{event.preventDefault();goToStep(Math.min(5,active+1));});
  function measure(){
    w=scene.clientWidth; h=scene.clientHeight;
    if(!h)return;
    available=story.offsetHeight-h;
    ground=Math.round(h*(w<=760 ? .735 : .713));
    const chapterBottom=Math.max(...chapters.map(el=>el.offsetTop+el.offsetHeight));
    const room=ground-chapterBottom-15;
    unit=Math.round(Math.min(clamp(w*.285,Math.min(w*.806,312),465),h*.419,Math.max(148,room/.64)));
    world.style.setProperty('--pitch',unit+'px');
    for (let i=0;i<stations.length;i++){
      stations[i].style.left=(i*100-50)+'%';
      if(i===4)stations[i].style.top='140%';
      dots[i].setAttribute('aria-label',$('h2',chapters[i]).textContent);
    }
    scene.style.setProperty('--wash-end',Math.round(ground-.68*unit)+'px');
    renderStory(true);
  }
  function chapterAt(i){
    if(active===i)return;
    active=i;step.textContent='0'+(i+1);
    chapters.forEach((el,j)=>{
      el.classList.toggle('current',j===i);
      el.inert=j!==i;
      if(i===j)dots[j].setAttribute('aria-current','step');
      else dots[j].removeAttribute('aria-current');
    });
    $('.walk').style.visibility=i===5?'hidden':'visible';
  }
  // Interpolate short wheel steps without trapping the wheel or changing scroll position.
  let cameraOffset=0,lastFrame=0;
  function renderStory(force=false){
    if(!h)return;
    const actual=story.getBoundingClientRect().top;
    if(!force&&(actual>h||actual< -available-h)){cameraOffset=actual;return;}
    const now=performance.now(),dt=clamp(now-lastFrame,8,50);
    lastFrame=now;
    if(force||Math.abs(cameraOffset-actual)>h*.82||Math.abs(cameraOffset-actual)<.65){
      cameraOffset=actual;
    }else{
      cameraOffset=lerp(cameraOffset,actual,1-Math.exp(-dt/53));
      scrolling();
    }
    const off=cameraOffset;
    const progress=clamp(-off/available);
    let idx=0;
    while(idx<4&&progress>progressAt[idx+1])idx++;
    const t=clamp((progress-progressAt[idx])/(progressAt[idx+1]-progressAt[idx]));
    const u=lerp(t,ease(t),.45);
    const stage=idx+u;
    chapterAt(Math.round(stage));
    const dist=progress<=.95?lerp(ends[idx],ends[idx+1],u):lerp(ends[5],length,ease((progress-.95)/.05));
    const lead=clamp((h-off)/h);
    const drawn=clamp((dist-ends[0]*(1-ease(lead)))/length)*inkLength;
    route.style.strokeDashoffset=inkLength-drawn;
    const nib=route.getPointAtLength(drawn);
    const shift=ease(clamp((stage-2.98)/.94))-ease(clamp((stage-4)/.97));
    const center=lerp(w<760 ? .50 : .36,.5,clamp(stage/5));
    const cx=lerp(idx,idx+1,u)*unit;
    const cy=clamp(lerp(nib.y/140,shift,.32))*unit*1.4;
    const dx=w*center-cx,dy=ground-cy;
    // Mirror the camera, route and pen for Arabic. The drawings stay readable.
    const dir=rtl()?-1:1;
    world.style.transformOrigin='0 0';
    world.style.transform='translate3d('+(rtl()?w-dx:dx)+'px,'+dy+'px,0) scaleX('+dir+')';
    const tip=dx+nib.x*unit/100;
    const angle=-50+Math.sin(dist*.13)*2.2-12*Math.sin(stage*Math.PI);
    writeAt(storyPen,rtl()?w-tip:tip,dy+nib.y*unit/100,rtl()?-180-angle:angle,clamp(unit/370,.38,1.02));
    for (let i=0;i<stations.length;i++){
      const el=stations[i],factor=clamp(1-Math.abs(i-stage));
      el.style.opacity=.28+.72*ease(clamp(1.33*factor));
      el.style.filter='grayscale('+(1-factor)*.87+')';
      el.style.transform='scaleX('+dir+') translateY('+(1-factor)*2+'%)';
    }
    decline.style.strokeDashoffset=1-ease(clamp((lead-.18)/.74));
    rise.style.strokeDashoffset=1-ease(clamp((stage-4.42)/.56));
    foot.classList.toggle('light',dy+.99*unit<h-48);
    scene.style.setProperty('--wash',clamp(cy/(unit*.42)));
  }
  let queued=false;
  function scrolling(){
    if(queued)return;
    queued=true;
    raf(()=>{
      queued=false;
      siteHeader.classList.toggle('floating',scrollY>42);
      if(root.classList.contains('sketching')&&scrollY>hero.offsetHeight*.46)finish();
      renderStory();
      const jb=jobs.getBoundingClientRect();
      jobs.style.setProperty('--journey',clamp((innerHeight*.7-jb.top)/jb.height)*97+'%');
    });
  }
  window.addEventListener('scroll',scrolling,{passive:true});
  let prevWidth=innerWidth;
  window.addEventListener('resize',()=>{
    if(prevWidth!==innerWidth)finish();
    prevWidth=innerWidth;
    measure();scrolling();
  });
  $('.lang').addEventListener('click',()=>{
    finish();measure();scrolling();
    document.fonts.ready.then(measure);
    if(scrollY<12)drawIntro();
  });
  reduced.addEventListener('change',()=>{finish();measure();scrolling();});
  document.fonts.ready.then(measure);
  measure();scrolling();

  // One short-lived ink stroke trails a real, accurately positioned pen tip.
  // Native controls and text fields keep their own cursors.
  const pointer=pen.cloneNode(true);
  pointer.className.baseVal='quill pointer-pen';
  pointer.removeAttribute('style');
  pointer.style.display='none';
  document.body.append(pointer);
  pointer.insertAdjacentHTML('beforebegin','<svg aria-hidden="true" class="trail"><path/><circle r="0"/></svg>');
  const trail=$('.trail'), ink=$('path',trail), ring=$('circle',trail);
  const pointsOnPage=[];
  let pointerFrame=0,magnet=null,card=null,lastX=0,lastY=0;
  function trailTick(now){
    while(pointsOnPage.length && now-pointsOnPage[0][2]>185)pointsOnPage.shift();
    ink.setAttribute('d',pointsOnPage.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' '));
    pointerFrame=pointsOnPage.length?raf(trailTick):0;
  }
  function resetCursor(){
    pointer.style.display='none';ring.setAttribute('r',0);
    root.classList.remove('pen-mode');
    pointsOnPage.length=0;
    for(const el of [halo,doodles,photo])el.style.translate='0 0';
  }
  document.addEventListener('pointermove',e=>{
    if(!fine.matches||reduced.matches||e.pointerType==='touch'||$('dialog[open]')){
      resetCursor();return;
    }
    const x=e.clientX,y=e.clientY;
    const interactive=e.target.closest('button,a,summary,input,select,textarea');
    const turn=clamp((x-lastX)*.48+(y-lastY)*.12,-14,14);
    if(Math.hypot(x-lastX,y-lastY)>160)pointsOnPage.length=0;
    lastX=x;lastY=y;
    if(!interactive&&!e.buttons){
      root.classList.add('pen-mode');
      pointer.style.display='block';
      writeAt(pointer,x,y,-48+turn,.188);
      ring.setAttribute('r',0);
      pointsOnPage.push([x,y,performance.now()]);
      if(pointsOnPage.length>30)pointsOnPage.shift();
      if(!pointerFrame)pointerFrame=raf(trailTick);
    }else{
      pointer.style.display='none';root.classList.remove('pen-mode');
      ring.setAttribute('cx',x);ring.setAttribute('cy',y);ring.setAttribute('r',e.buttons?7:16);
    }
    const button=e.target.closest('.pill'), paper=e.target.closest('.project');
    if(magnet&&magnet!==button){
      magnet.style.removeProperty('--mx');magnet.style.removeProperty('--my');
    }
    if(card&&card!==paper){
      for(const key of ['--rx','--ry','--spot-x','--spot-y'])card.style.removeProperty(key);
    }
    magnet=button;card=paper;
    if(button||paper){
      const el=button||paper,b=el.getBoundingClientRect();
      const u=(x-b.left)/b.width-.5,v=(y-b.top)/b.height-.5;
      if(button){el.style.setProperty('--mx',u*13+'px');el.style.setProperty('--my',v*11+'px');}
      else {
        el.style.setProperty('--rx',v*-6+'deg');el.style.setProperty('--ry',u*6+'deg');
        el.style.setProperty('--spot-x',x-b.left+'px');el.style.setProperty('--spot-y',y-b.top+'px');
      }
    }
    if(scrollY<hero.offsetHeight&&!root.classList.contains('sketching')){
      const u=x/innerWidth-.5,v=y/innerHeight-.5;
      for(const [el,rate] of [[doodles,37],[photo,10],[halo,-18]])el.style.translate=u*rate+'px '+v*rate+'px';
    }
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',resetCursor);
  window.addEventListener('blur',resetCursor);
  reduced.addEventListener('change',resetCursor);
  fine.addEventListener('change',resetCursor);
  document.addEventListener('keydown',e=>{if(e.key==='Tab')resetCursor();});
  document.addEventListener('click',()=>{if($('dialog[open]'))resetCursor();});

  document.addEventListener('focusin',e=>e.target.closest('.entering')?.classList.remove('entering'));
  const metrics=list('.metric b').map(el=>[el,el.textContent]);
  function count(){
    const start=performance.now();
    function draw(now){
      let pending=false;
      metrics.forEach(([el,target],i)=>{
        const number=parseFloat(target);
        const t=reduced.matches?1:clamp((now-start-i*110)/1330);
        el.textContent=t===1?target:(number*(1-(1-t)**3)).toFixed(target.split('.')[1].length-1)+target.slice(-1);
        if(t<1)pending=true;
      });
      if(pending)raf(draw);
    }
    raf(draw);
  }
  if(!reduced.matches&&'IntersectionObserver' in window){
    const watcher=new IntersectionObserver(entries=>{
      for(const item of entries){
        if(!item.isIntersecting)continue;
        watcher.unobserve(item.target);
        if(item.target.matches('.results')){count();continue;}
        item.target.classList.remove('entering');item.target.classList.add('entered');
      }
    },{threshold:.06});
    watcher.observe($('.results'));
    for(const el of list('.project,.jobs article,.questions details,.lead,.section-head,.bio,.photo,.contact-top')){
      el.classList.add('entering');
      if (el.matches('.project:nth-child(even)'))el.style.setProperty('--delay','85ms');
      watcher.observe(el);
    }
  }
})();
