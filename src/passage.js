import {places, legs} from './data/tripData.js';

const vistas=Object.values(import.meta.glob('./assets/cinema/vista-*.webp',{eager:true,import:'default',query:'?url'}));
const textures=import.meta.glob('./assets/cinema/*.webp',{eager:true,import:'default',query:'?url'});
const ids=Object.keys(places);
const clamp=v=>Math.min(1,Math.max(0,v));
const ease=t=>t*t*(3-2*t);

export function mountPassage(stage, seek, report) {
  const figure=stage.closest('figure');
  const caption=document.createElement('section');
  caption.className='journey-console';
  caption.innerHTML=`<div class="journey-readout"><div><small class="journey-stamp"></small><h1></h1><a class="journey-service"></a></div>
    <div class="journey-times"></div></div><div class="journey-line">
    <div class="journey-stations" aria-label="Journey stops">${ids.map((id,i)=>`<button type="button" data-index="${i}" aria-label="Show ${places[id].name}"><i></i><span>${places[id].name}</span></button>`).join('')}</div>
    <a href="#itinerary" class="journey-skip" data-trip-link>Schedule ↓</a></div></section>`;
  figure.append(caption);
  caption.querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>seek(Number(b.dataset.index)));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const horizon=document.createElement('canvas'), model=document.createElement('canvas');
  horizon.setAttribute('aria-hidden','true');model.setAttribute('aria-hidden','true');
  stage.append(horizon,model);
  const ctx=horizon.getContext('2d');
  const pics=new Map();
  let current=0,target=0,index=-1,last=0,frame=0,visible=true;
  let width=0,height=0,world,failed=false;
  function queue(){
    if(!frame && visible && !stage.hidden && !document.hidden)frame=requestAnimationFrame(draw);
  }
  function sky(i) {
    if(!pics.has(i)){
      const im=new Image();im.decoding='async';im.onload=queue;im.src=vistas[i];pics.set(i,im);
    }
    return pics.get(i);
  }
  function info(i){
    if(i===index)return;index=i;
    const id=ids[i], p=places[id], leg=legs.find(l=>l.id===p.leg);
    caption.querySelector('h1').textContent=p.name;
    caption.querySelector('.journey-stamp').textContent=`${String(i+1).padStart(2,'0')} / 08   ·   ${leg.date} 2027`;
    const service=caption.querySelector('.journey-service');
    service.textContent=leg.name+(leg.number?' · '+leg.number:'')+' ↗';
    service.href='#map/'+id;service.setAttribute('aria-label','Explore '+leg.name+' on the map');
    caption.querySelector('.journey-times').innerHTML=[leg.dep,leg.arr].map(([city,code,time,date],j)=>
      `<div><small>${j?'Arrival':'Departure'} · ${date}</small><b>${time}</b><span>${city}${code?' · '+code:''}</span></div>`).join('');
    caption.querySelectorAll('[data-index]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    report(i);
  }
  function plate(im,offset,opacity){
    if(!im.complete || !im.naturalWidth || opacity<=0)return false;
    ctx.globalAlpha=opacity;
    const w=horizon.width,h=horizon.height;
    const band=world ? h*.55 : h;
    const y=0;
    // Extend the edge colours outside the painted band. The skyline keeps a
    // consistent height behind the perspective terrain on wide monitors.
    if(world)ctx.drawImage(im,0,im.height-3,im.width,3,0,y+band-1,w,h-y-band+2);
    // The high sky moves least. Perspective shear increases toward the riverbank.
    for(let row=0;row<24;row++){
      const f=row/24, dx=(.02+.063*f*f)*w*offset;
      ctx.drawImage(im,0,im.height*f,im.width,im.height/24,-w*.085+dx,y+band*f,w*1.17,band/24+.8);
    }
    ctx.globalAlpha=1;return true;
  }
  function draw(now){
    frame=0;
    if(stage.hidden || !width || !height || !visible || document.hidden)return;
    const dt=Math.min(50,now-(last||now-16));last=now;
    current+=(target-current)*(1-Math.exp(-dt/116));
    if(Math.abs(target-current)<.00008)current=target;
    const pos=current*7, base=Math.min(6,Math.floor(pos)), t=pos-base;
    const fraction=ease(clamp((t-.11)/.78)),cam=(base+fraction)/7;
    const chosen=Math.round(cam*7);
    info(chosen);
    const a=sky(base),b=t>.03 || base===6?sky(base+1):null;
    const blend=ease(clamp((t-.28)/.44));
    // The upper panorama is the distant layer. Track, wheels, near plants and
    // rolling terrain are independently projected through the moving 3D camera.
    const painted=plate(a,-fraction,1);
    if(b)plate(b,1-fraction,painted?blend:1);
    if(painted || b?.naturalWidth)horizon.classList.add('ready');
    if(world){world.draw(cam);model.classList.add('ready');}
    if(current!==target)queue();
  }
  function resize(){
    width=stage.clientWidth;height=stage.clientHeight;
    if(!width || !height)return;
    horizon.width=Math.min(2100,Math.round(width*devicePixelRatio));
    horizon.height=Math.round(horizon.width*height/width);
    world?.resize(width,height);queue();
  }
  // Low-data devices get the generated location art and the same stop controls.
  async function prepare(){
    if(navigator.connection?.saveData)return;
    try{
      const [T,{createWorld}]=await Promise.all([import('three'),import('./passage-world.js')]);
      const loader=new T.TextureLoader();
      async function tex(name){
        const map=await loader.loadAsync(textures['./assets/cinema/'+name+'.webp']);
        map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
      }
      const [engine,coach,cab,ballast,...plants]=await Promise.all(['engine','coach','cab','ballast','tree-0','tree-1','tree-2','tree-3'].map(tex));
      world=createWorld(model,{engine,coach,cab,ballast},plants);resize();
    }catch{failed=true;stage.dataset.render='landscape';}
  }
  model.addEventListener('webglcontextlost',event=>{event.preventDefault();world=null;model.classList.remove('ready');});
  model.addEventListener('webglcontextrestored',()=>{if(!failed)prepare();});
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){last=0;queue();}}).observe(stage);
  document.addEventListener('visibilitychange',queue);
  reduced.addEventListener('change',()=>{current=target;queue();});
  info(0);resize();prepare();
  return {scroll(value,immediate=false){
    target=clamp(value);if(immediate||reduced.matches||navigator.connection?.saveData)current=target;
    queue();
  }};
}
