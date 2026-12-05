import {places, legs, days} from './data/tripData.js';
import './styles/passage-glass.css';

const assets=import.meta.glob('./assets/cinema/*.webp',{eager:true,import:'default',query:'?url'});
const imageUrl=name=>assets['./assets/cinema/'+name+'.webp'];
const ids=Object.keys(places);
const shots=[
  [0,'vista-0'], [.49,'vista-link-deccan'], [1,'vista-1'], [2,'vista-2'],
  [3,'vista-3'], [3.5,'vista-link-aravalli'], [4,'vista-4'], [5,'vista-5'],
  [6,'vista-6'], [6.57,'vista-link-estuary'], [7,'vista-7'],
];
const clamp=v=>Math.min(1,Math.max(0,v));
const ease=t=>t*t*(3-2*t);

// A damped light reflection under the curved edge of the timetable. It is
// invisible at rest and only schedules a frame while the spring is settling.
function bindGlassLight(ticket, reduced) {
  const light = ticket.querySelector('.journey-edge-light');
  let x = .5, y = .5, targetX = x, targetY = y;
  let vx = 0, vy = 0, frame = 0, previousTime = 0;

  function step(now) {
    frame = 0;
    if (document.hidden || reduced.matches || !ticket.matches(':hover')) return;
    const dt = Math.min((now - previousTime) / 1000 || .016, .032);
    previousTime = now;
    const damping = Math.exp(-17 * dt);
    vx = (vx + (targetX - x) * 235 * dt) * damping;
    vy = (vy + (targetY - y) * 235 * dt) * damping;
    x += vx * dt;
    y += vy * dt;
    light.style.transform = `translate(${(x - .5) * 100}%, ${(y - .5) * 100}%)`;
    if (Math.abs(targetX-x) + Math.abs(targetY-y) + Math.abs(vx) + Math.abs(vy) > .003) {
      frame = requestAnimationFrame(step);
    }
  }
  ticket.addEventListener('pointermove', event => {
    if (reduced.matches) return;
    const rect = ticket.getBoundingClientRect();
    targetX = clamp((event.clientX - rect.left) / rect.width);
    targetY = clamp((event.clientY - rect.top) / rect.height);
    if (!frame) {
      previousTime = performance.now();
      frame = requestAnimationFrame(step);
    }
  }, {passive:true});
}

export function mountPassage(stage, seek, report) {
  const figure=stage.closest('figure');
  const caption=document.createElement('section');
  caption.className='journey-console';
  caption.innerHTML=`<div class="journey-panel">
    <header class="journey-readout">
      <div class="journey-edition"><span class="journey-folio"></span><small class="journey-stamp"></small></div>
      <div class="journey-title-window"><h1></h1></div>
    </header>
    <div class="journey-ticket">
      <div class="journey-lens" aria-hidden="true"><i></i></div>
      <div class="journey-meniscus" aria-hidden="true"><i class="journey-edge-light"></i></div>
      <div class="journey-service-row"><a class="journey-service"></a></div>
      <div class="journey-times"></div>
      <details class="journey-day">
        <summary><span><small class="journey-day-date"></small><strong class="journey-day-title"></strong></span></summary>
        <div class="journey-day-detail">
          <p></p><ul></ul><a href="#itinerary" data-trip-link>Full schedule <span class="journey-arrow" aria-hidden="true"></span></a>
        </div>
      </details>
    </div>
  </div>
  <div class="journey-line">
    <div class="journey-stations" role="group" aria-label="Journey stops"><i class="journey-track-fill" aria-hidden="true"></i>${ids.map((id,i)=>`<button type="button" data-index="${i}" aria-label="Show ${places[id].name}"><i></i><span>${places[id].name}</span></button>`).join('')}</div>
    <a href="#itinerary" class="journey-skip" data-trip-link>Schedule <span class="journey-arrow" aria-hidden="true"></span></a>
  </div>`;
  figure.append(caption);
  const stopButtons=[...caption.querySelectorAll('[data-index]')];
  stopButtons.forEach((button,i)=>button.onclick=()=>seek(i));
  const heading = caption.querySelector('h1');
  const titleWindow = heading.parentElement;
  const folio = caption.querySelector('.journey-folio');
  const ticket = caption.querySelector('.journey-ticket');
  const lens = ticket.querySelector('.journey-lens i');
  const track = caption.querySelector('.journey-track-fill');
  const dayCard=caption.querySelector('.journey-day');
  const daySummary=dayCard.querySelector('summary span');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  bindGlassLight(ticket, reduced);
  const horizon=document.createElement('canvas'), model=document.createElement('canvas');
  horizon.setAttribute('aria-hidden','true');model.setAttribute('aria-hidden','true');
  stage.append(horizon,model);
  const ctx=horizon.getContext('2d');
  const pics=new Map();
  let current=0,target=0,index=-1,dayIndex=-1,last=0,frame=0,visible=true,lastPlate;
  let width=0,height=0,world,failed=false,waterTimer=0,lastMove=0;
  function queue(){
    clearTimeout(waterTimer);
    if(!frame && visible && !stage.hidden && !document.hidden)frame=requestAnimationFrame(draw);
  }
  function drawWater(now) {
    if(stage.hidden || !visible || document.hidden || reduced.matches || !world) return;
    if(world.draw(current,now) && now-lastMove<6500) queueWater();
  }
  function queueWater(){
    waterTimer=setTimeout(()=>requestAnimationFrame(drawWater),55);
  }
  function sky(i) {
    if(!pics.has(i)){
      const im=new Image();im.decoding='async';im.onload=queue;im.src=imageUrl(shots[i][1]);pics.set(i,im);
    }
    return pics.get(i);
  }
  // Roll the station names within the same baseline. The semantic heading
  // updates immediately even when the traveller reverses mid-transition.
  function changeStation(name, direction) {
    const previous = heading.textContent;
    heading.getAnimations().forEach(animation => animation.cancel());
    titleWindow.querySelector('.journey-outgoing')?.remove();
    heading.textContent = name;
    if (!previous || reduced.matches) return;

    const outgoing = document.createElement('span');
    outgoing.className = 'journey-outgoing';
    outgoing.setAttribute('aria-hidden', 'true');
    outgoing.textContent = previous;
    titleWindow.append(outgoing);
    const timing = { duration: 540, easing: 'cubic-bezier(.2,.72,.22,1)' };
    const shift = amount => `translateY(${amount * direction}%)`;
    const leave = outgoing.animate([
      { transform: 'none', opacity: 1 }, { transform: shift(-76), opacity: 0 }
    ], timing);
    leave.onfinish = () => outgoing.remove();
    heading.animate([
      { transform: shift(68), opacity: 0 }, { transform: 'none', opacity: 1 }
    ], timing);

    // A single reflection bends across the glass and dissipates. Only its
    // composited transform and opacity move; the backdrop blur stays fixed.
    lens.getAnimations().forEach(animation => animation.cancel());
    lens.animate([
      { transform: `translateX(${-85 * direction}%) skewX(-18deg) scaleX(.48)`, opacity: 0 },
      { opacity: .70, offset: .32 },
      { transform: `translateX(${75 * direction}%) skewX(8deg) scaleX(1.32)`, opacity: .22, offset: .70 },
      { transform: `translateX(${145 * direction}%) skewX(-6deg) scaleX(.8)`, opacity: 0 }
    ], { duration: 820, easing: 'cubic-bezier(.20,.62,.26,1)' });
  }
  function info(i){
    if(i===index)return;
    const direction = i < index ? -1 : 1;
    index=i;
    const id=ids[i], p=places[id], leg=legs.find(l=>l.id===p.leg);
    changeStation(p.name, direction);
    folio.textContent = `${p.n} / ${String(ids.length).padStart(2, '0')}`;
    folio.setAttribute('aria-label', `Stop ${i+1} of ${ids.length}`);
    caption.querySelector('.journey-stamp').textContent=`${leg.date} 2027`;
    const service=caption.querySelector('.journey-service');
    service.textContent=leg.name+(leg.number?' · '+leg.number:'');
    service.href='#map/'+id;service.setAttribute('aria-label','Explore '+leg.name+' on the map');
    caption.querySelector('.journey-times').innerHTML=[leg.dep,leg.arr].map(([city,code,time,date],j)=>
      `<div><small>${j?'Arrival':'Departure'} · ${date}</small><b>${time}</b><span>${city}${code?' · '+code:''}</span></div>`).join('');
    stopButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    report(i);
  }
  function dayInfo(i) {
    if(i===dayIndex) return;
    const direction = Math.sign(i - dayIndex);
    const animateDay = dayIndex >= 0 && !reduced.matches;
    dayIndex=i;
    const day=days[i];
    daySummary.querySelector('.journey-day-date').textContent=day.date;
    daySummary.querySelector('.journey-day-title').textContent=day.title;
    dayCard.querySelector('p').textContent=day.intro;
    dayCard.querySelector('ul').replaceChildren(...day.steps.map(step=>{
      const li=document.createElement('li');
      li.textContent=step;
      return li;
    }));
    if (animateDay) {
      daySummary.getAnimations().forEach(animation => animation.cancel());
      daySummary.animate([
        { transform: `translateY(${direction * 4}px)`, opacity: .65 },
        { transform: 'none', opacity: 1 }
      ], { duration: 320, easing: 'ease-out' });
    }
  }
  function plate(im,offset,opacity){
    if(!im.complete || !im.naturalWidth || opacity<=0)return false;
    ctx.globalAlpha=opacity;
    const w=horizon.width,h=horizon.height;
    const band = world ? Math.round(h * .52) : h;
    const plateWidth = w * 1.17;
    const scale = Math.max(plateWidth / im.width, band / im.height);
    const sourceWidth = plateWidth / scale, sourceHeight = band / scale;
    const sourceX = (im.width - sourceWidth) / 2;
    const sourceY = im.height - sourceHeight;
    if (world) ctx.drawImage(im, sourceX, im.height-2, sourceWidth, 2, 0, band, w, h-band);
    // Meet at exact device pixels so a crossfade never double-exposes a seam.
    // Anchor the crop to the bank and keep trees in their natural proportions.
    for (let row=0; row<12; row++) {
      const top = Math.round(band * row/12), bottom = Math.round(band * (row+1)/12);
      const depth = top/band;
      const dx = (.02 + .063 * depth * depth) * w * offset;
      ctx.drawImage(im, sourceX, sourceY + top/scale, sourceWidth, (bottom-top)/scale,
        -w*.085 + dx, top, plateWidth, bottom-top);
    }
    ctx.globalAlpha=1;return true;
  }
  function draw(now){
    frame=0;
    if(stage.hidden || !width || !height || !visible || document.hidden)return;
    const dt=Math.min(50,now-(last||now-16));last=now;
    current+=(target-current)*(1-Math.exp(-dt/103));
    if(Math.abs(target-current)<.00016)current=target;
    const position=current*(ids.length-1);
    const base=Math.min(ids.length-2,Math.floor(position));
    const t=position-base;
    const from=places[ids[base]].day;
    const to=places[ids[base+1]].day;
    info(Math.round(position));
    dayInfo(Math.round(from+(to-from)*t));
    track.style.transform = `scaleX(${current})`;
    // Borrow the rail camera's existing inertia and frame loop. The glass
    // trails a scroll by at most five pixels and comes to rest with the train.
    const lag = reduced.matches ? 0 : Math.max(-5, Math.min(5, (target-current)*180));
    ticket.style.transform = lag ? `translateY(${lag.toFixed(2)}px)` : '';

    const shot=Math.max(0,shots.findIndex(([at])=>at>position)-1);
    const left=position===ids.length-1?shots.length-2:shot;
    const phase=clamp((position-shots[left][0])/(shots[left+1][0]-shots[left][0]));
    const a=sky(left), b=sky(left+1);
    if(phase>.58 && left+2<shots.length)sky(left+2);
    const blend=ease(clamp((phase-.11)/.78));
    const painted=plate(a,-phase,1);
    const blended=plate(b,1-phase,painted?blend:1);
    if(painted || blended)lastPlate=blended&&blend>=.5?b:painted?a:b;
    else if(lastPlate)plate(lastPlate,0,1);
    if(lastPlate)horizon.classList.add('ready');
    lastMove=now;
    const onWater=world?.draw(current,reduced.matches?0:now);
    if(world)model.classList.add('ready');
    if(current!==target)queue();
    else if(onWater && !reduced.matches)queueWater();
  }
  function resize(){
    width=stage.clientWidth;height=stage.clientHeight;
    if(!width || !height)return;
    horizon.width=Math.min(1800,Math.round(width*devicePixelRatio));
    horizon.height=Math.round(horizon.width*height/width);
    world?.resize(width,height);queue();
  }
  // Low-data devices get the generated location art and the same stop controls.
  async function prepare(){
    if(navigator.connection?.saveData)return;
    try{
      const {loadWorld}=await import('./passage-world.js');
      world=await loadWorld(model,imageUrl);
      resize();
    }catch{failed=true;stage.dataset.render='landscape';}
  }
  model.addEventListener('webglcontextlost',event=>{event.preventDefault();world=null;model.classList.remove('ready');});
  model.addEventListener('webglcontextrestored',()=>{if(!failed)prepare();});
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){last=0;queue();}}).observe(stage);
  document.addEventListener('visibilitychange',queue);
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      caption.getAnimations({subtree:true}).forEach(animation => animation.cancel());
      titleWindow.querySelector('.journey-outgoing')?.remove();
    }
    current=target;
    queue();
  });
  figure.addEventListener('journeyhome',()=>{target=current=0;queue();});
  info(0);dayInfo(0);resize();prepare();
  return {scroll(value,immediate=false){
    target=clamp(value);if(immediate||reduced.matches||navigator.connection?.saveData)current=target;
    queue();
  }};
}
