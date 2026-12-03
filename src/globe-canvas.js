import {geoOrthographic,geoPath,geoGraticule10,geoDistance} from 'd3-geo';
import { mountRelief } from './globe-relief.js';
import {places} from './data/tripData.js';

// Orthographic canvas rendering keeps the stop picker and rotation usable on non-WebGL devices.
export function mountGlobe(stage,onPick,land,geometry){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable');
  const projection=geoOrthographic().clipAngle(90),path=geoPath(projection,ctx);
  const grid=geoGraticule10(),sphere={type:'Sphere'};
  const route={type:'MultiLineString',coordinates:Object.values(geometry.routes).flatMap(r=>r.lines).map(line=>line.map(([lat,lon])=>[lon,lat]))};
  const label=document.getElementById('globe-label'),zoom=document.getElementById('globe-zoom');
  let selected='kottayam',lat=21,lon=75,close=false,drag,frame;
  const pins=new Map();
  let drawRelief;
  // Reuse a small print texture while rotating. Land and route paths only project once per frame.
  const grain = document.createElement('canvas');
  grain.width = grain.height = 4;
  const grainCtx = grain.getContext('2d');
  grainCtx.fillStyle = 'rgba(0,0,0,.085)';
  grainCtx.fillRect(0, 0, 1, 1);
  grainCtx.fillRect(2, 2, .75, .75);
  const landGrain = ctx.createPattern(grain, 'repeat');
  function shape(feature,fill,stroke){
    ctx.beginPath();path(feature);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function draw(){
    frame=0;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,1.5);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const radius = Math.min(w,h) * (close ? 1.65 : .44);
    projection.translate([w/2,h/2]).scale(radius).rotate([-lon,-lat]);
    stage.classList.toggle('is-close',close);
    const dark=document.documentElement.dataset.appearance==='dark';
    // The same light falls on land and water, including in the enlarged view.
    function surface(highlight, middle, limb) {
      const light = ctx.createRadialGradient(w/2-radius*.35, h/2-radius*.42, radius*.04, w/2, h/2, radius);
      light.addColorStop(0, highlight);
      light.addColorStop(.76, middle);
      light.addColorStop(1, limb);
      return light;
    }
    const ocean = dark ? surface('#535353','#262626','#101010') : surface('#548884','#2b5a58','#173c3c');
    const landInk = dark ? surface('#c3c3c3','#888888','#4c4c4c') : surface('#f6efcf','#c9d7b8','#86a69a');
    const routeInk = dark ? '#a6e6c9' : '#b04e1e';
    shape(sphere, ocean);
    shape(land, landInk);
    ctx.fillStyle = landGrain;
    ctx.fill();
    ctx.lineWidth=.5;
    shape(grid,null,dark?'#ffffff32':'#eef5dc50');
    ctx.lineWidth=1;
    shape(sphere,null,dark?'#ffffff7a':'#e5efe0b0');
    ctx.lineWidth=3.6;
    shape(route,null,dark?'#151515':'#fff2ce');
    ctx.lineWidth=1.8;
    ctx.strokeStyle=routeInk;
    ctx.stroke();
    drawRelief?.(w, h, radius, ratio, lon, lat);
    pins.clear();label.hidden=true;
    for(const [id,p] of Object.entries(places)){
      const point=[p.point[1],p.point[0]];
      if(geoDistance([lon,lat],point)>Math.PI/2)continue;
      const [x,y]=projection(point);
      if(close && Math.hypot(x-w/2,y-h/2)>Math.min(w,h)*.44)continue;
      pins.set(id,[x,y]);ctx.fillStyle=routeInk;
      ctx.beginPath();ctx.arc(x,y,id===selected?4:2.3,0,2*Math.PI);ctx.fill();
      if(id===selected){ctx.beginPath();ctx.arc(x,y,8,0,2*Math.PI);ctx.strokeStyle=dark?routeInk:'#fff1c6';ctx.lineWidth=1.5;ctx.stroke();}
      if(id===selected){label.hidden=false;label.style.left=x+'px';label.style.top=y+'px';}
    }
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
  function focus(id){selected=id;const place=places[id];lat=close?place.point[0]:place.point[0]*.65+8;lon=place.point[1];label.textContent=place.name;schedule();}
  zoom.onclick=()=>{close=!close;zoom.setAttribute('aria-pressed',String(close));zoom.textContent=close?'Full globe':'Closer view';focus(selected);};
  stage.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,lon,lat};stage.setPointerCapture(e.pointerId);};
  stage.onpointermove=e=>{if(drag){const k=close?.1:.32;lon=drag.lon-(e.clientX-drag.x)*k;lat=Math.max(-83,Math.min(83,drag.lat+(e.clientY-drag.y)*k));schedule();}};
  stage.onpointerup=e=>{
    if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
      const box=stage.getBoundingClientRect();let best=18,match;
      const scale=box.width/stage.clientWidth;
      for(const [id,[x,y]] of pins){const d=Math.hypot(e.clientX-box.left-x*scale,e.clientY-box.top-y*scale);if(d<best){match=id;best=d;}}
      if(match)onPick(match);
    }
    drag=null;
  };
  stage.onpointercancel=()=>{drag=null;};
  stage.addEventListener('keydown', e => {
    const turns = {ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8]};
    if (!turns[e.key]) return;
    e.preventDefault(); lon += turns[e.key][0]; lat = Math.max(-83, Math.min(83, lat + turns[e.key][1])); schedule();
  });
  stage.append(canvas);zoom.hidden=false;
  new ResizeObserver(schedule).observe(stage);
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  draw();
  // Let the interactive vector map paint before optional GPU work or a texture fetch.
  if (!navigator.connection?.saveData) {
    const prepareRelief = () => { drawRelief = mountRelief(stage, schedule); };
    if ('requestIdleCallback' in window) window.requestIdleCallback(prepareRelief);
    else setTimeout(prepareRelief, 100);
  }
  return {focus};
}
