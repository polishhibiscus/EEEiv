import { places } from './data/tripData.js';

const ids=Object.keys(places);
const el=id=>document.getElementById(id);
const figure=document.querySelector('.diorama');
let selected=0, globe, globeTask, trainTask;
function chooseStop(index) {
  selected=(index+ids.length)%ids.length;
  const id=ids[selected],place=places[id];
  el('stop-count').textContent='Stop '+String(selected+1).padStart(2,'0')+' / '+String(ids.length).padStart(2,'0');
  el('open-place').textContent=place.name;
  el('open-place').setAttribute('aria-label','Explore '+place.name+' in Map');
  el('open-place').href='#map/'+id;
  globe?.focus(id);
}
function showScene(mode){
  figure.dataset.scene=mode;
  el('globe-panel').hidden=mode!=='globe';
  el('railway-panel').hidden=mode!=='railway';
  for(const button of figure.querySelectorAll('[data-scene-choice]')) button.setAttribute('aria-pressed',String(button.dataset.sceneChoice===mode));
  if(mode==='railway' && !trainTask)trainTask=import('./train-scene.js').then(m=>m.mountTrain(el('train-stage'))).catch(()=>{});
  if(mode==='globe' && !globeTask){
    const mount=m=>m.mountGlobe(el('globe-stage'),id=>chooseStop(ids.indexOf(id)));
    globeTask=import('./globe.js').then(mount).catch(()=>import('./globe-canvas.js').then(mount)).then(view=>{
    globe=view;globe.focus(ids[selected],true);scheduleFrame();
    }).catch(()=>{});
  }
}
for(const button of figure.querySelectorAll('[data-scene-choice]'))button.onclick=()=>showScene(button.dataset.sceneChoice);
el('prev-place').onclick=()=>chooseStop(selected-1);
el('next-place').onclick=()=>chooseStop(selected+1);
chooseStop(0);
const observer=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)){observer.disconnect();showScene(figure.dataset.scene);}
});
observer.observe(figure);

// The scene is pinned behind real content. Scroll distance controls the camera, sky and glass.
const now=el('now'),theatre=document.querySelector('.journey-theatre');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let pending=0, previous=-1;
function paintScroll(){
  pending=0;
  if(!now.classList.contains('is-active'))return;
  const viewport=Math.max(1,window.innerHeight),travel=Math.max(0,-now.getBoundingClientRect().top);
  const phase=reduced.matches?0:Math.min(1,travel/(viewport*.95));
  const itineraryProgress=Math.max(0,Math.min(1,(travel-now.querySelector('#schedule').offsetHeight*.10-viewport)/Math.max(1,now.scrollHeight-viewport*1.8)));
  now.style.setProperty('--chrome-shift',-travel+'px');
  now.style.setProperty('--horizon-shift',reduced.matches?'0px':(-phase*80-itineraryProgress*24)+'px');
  now.style.setProperty('--progress',phase.toFixed(4));
  now.style.setProperty('--wash',Math.min(.76,travel/viewport*.57).toFixed(3));
  now.style.setProperty('--sky-shift',(phase*-44)+'px');
  if(!el('globe-panel').hidden)globe?.setScroll(phase*.8+(reduced.matches?0:itineraryProgress*.2));
  const buried=travel>document.querySelector('.cover').offsetHeight*.72;
  if(buried!==previous){
    theatre.inert=buried;
    now.classList.toggle('reading',buried);
    previous=buried;
  }
}
function scheduleFrame(){if(!pending)pending=requestAnimationFrame(paintScroll);}
window.addEventListener('scroll',scheduleFrame,{passive:true});
window.addEventListener('resize',scheduleFrame);
window.addEventListener('hashchange',scheduleFrame);
reduced.addEventListener('change',scheduleFrame);
scheduleFrame();
