import {places, legs, days} from './data/tripData.js';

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

export function mountPassage(stage, seek, report) {
  const figure=stage.closest('figure');
  const caption=document.createElement('section');
  caption.className='journey-console';
  caption.innerHTML=`<div class="journey-panel">
    <div class="journey-readout"><small class="journey-stamp"></small><h1></h1><a class="journey-service"></a>
      <div class="journey-times"></div>
    </div>
    <details class="journey-day">
      <summary><span><small class="journey-day-date"></small><strong class="journey-day-title"></strong></span></summary>
      <div class="journey-day-detail">
        <p></p><ul></ul><a href="#itinerary" data-trip-link>Full schedule <span class="journey-arrow" aria-hidden="true">↗</span></a>
      </div>
    </details>
  </div>
  <div class="journey-line">
    <div class="journey-stations" role="group" aria-label="Journey stops">${ids.map((id,i)=>`<button type="button" data-index="${i}" aria-label="Show ${places[id].name}"><i></i><span>${places[id].name}</span></button>`).join('')}</div>
    <a href="#itinerary" class="journey-skip" data-trip-link>Schedule <span class="journey-arrow" aria-hidden="true">↗</span></a>
  </div>`;
  figure.append(caption);
  const stopButtons=[...caption.querySelectorAll('[data-index]')];
  stopButtons.forEach((button,i)=>button.onclick=()=>seek(i));
  const readout=caption.querySelector('.journey-readout');
  const dayCard=caption.querySelector('.journey-day');
  const daySummary=dayCard.querySelector('summary span');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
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
  function bringIn(element, distance) {
    if(reduced.matches) return;
    element.getAnimations().forEach(animation=>animation.cancel());
    element.animate([{opacity:.48,transform:`translateY(${distance}px)`},{opacity:1,transform:'none'}],
      {duration:300,easing:'cubic-bezier(.2,.7,.2,1)'});
  }
  function info(i){
    if(i===index)return;index=i;
    const id=ids[i], p=places[id], leg=legs.find(l=>l.id===p.leg);
    caption.querySelector('h1').textContent=p.name;
    caption.querySelector('.journey-stamp').textContent=`${leg.date} 2027`;
    const service=caption.querySelector('.journey-service');
    service.textContent=leg.name+(leg.number?' · '+leg.number:'');
    service.href='#map/'+id;service.setAttribute('aria-label','Explore '+leg.name+' on the map');
    caption.querySelector('.journey-times').innerHTML=[leg.dep,leg.arr].map(([city,code,time,date],j)=>
      `<div><small>${j?'Arrival':'Departure'} · ${date}</small><b>${time}</b><span>${city}${code?' · '+code:''}</span></div>`).join('');
    stopButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    if(i!==0)bringIn(readout,7);
    report(i);
  }
  function dayInfo(i) {
    if(i===dayIndex) return;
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
    if(i!==0)bringIn(daySummary,5);
  }
  function plate(im,offset,opacity){
    if(!im.complete || !im.naturalWidth || opacity<=0)return false;
    ctx.globalAlpha=opacity;
    const w=horizon.width,h=horizon.height;
    const band=world ? h*.52 : h;
    // Extend the edge colours outside the painted band. The skyline keeps a
    // consistent height behind the perspective terrain on wide monitors.
    if(world)ctx.drawImage(im,0,im.height-3,im.width,3,0,band-1,w,h-band+2);
    // The high sky moves least. Perspective shear increases toward the riverbank.
    for(let row=0;row<12;row++){
      const f=row/12, dx=(.02+.063*f*f)*w*offset;
      ctx.drawImage(im,0,im.height*f,im.width,im.height/12,-w*.085+dx,band*f,w*1.17,band/12+.8);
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
    caption.style.setProperty('--journey-progress',`${current*100}%`);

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
  reduced.addEventListener('change',()=>{current=target;queue();});
  figure.addEventListener('journeyhome',()=>{target=current=0;queue();});
  info(0);dayInfo(0);resize();prepare();
  return {scroll(value,immediate=false){
    target=clamp(value);if(immediate||reduced.matches||navigator.connection?.saveData)current=target;
    queue();
  }};
}
