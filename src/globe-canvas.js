import {geoOrthographic,geoPath,geoGraticule,geoDistance} from 'd3-geo';
import { minutesAt, position, recentReport } from './data/rail.js';
import { land, geometry, rail } from './data/geometry.js';
import {places} from './data/tripData.js';

// Orthographic canvas rendering keeps the stop picker and rotation usable on non-WebGL devices.
export function mountGlobe(stage,onPick,onTap){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable');
  const projection=geoOrthographic().clipAngle(90),path=geoPath(projection,ctx);
  const grid=geoGraticule().step([15, 15])(),sphere={type:'Sphere'};
  const route={type:'MultiLineString',coordinates:Object.values(geometry.routes).flatMap(r=>r.lines).map(line=>line.filter((_,i)=>i%Math.max(1,Math.floor(line.length/1200))===0||i===line.length-1).map(([lat,lon])=>[lon,lat]))};
  const label=document.getElementById('globe-label'),zoom=document.getElementById('globe-zoom');
  let selected='kottayam',lat=21,lon=75,close=false,drag,frame;
  let stageW=stage.clientWidth,stageH=stage.clientHeight;
  let gradKey='',oceanGrad,landGrad;
  const pins=new Map();
  function shape(feature,fill,stroke){
    ctx.beginPath();path(feature);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function draw(){
    frame=0;
    const w=stageW||stage.clientWidth,h=stageH||stage.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,1.5);
    const cw=Math.round(w*ratio),ch=Math.round(h*ratio);
    if(canvas.width!==cw||canvas.height!==ch){
      canvas.width=cw;canvas.height=ch;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const radius = Math.min(w,h) * (close ? 1.65 : .44);
    projection.translate([w/2,h/2]).scale(radius).rotate([-lon,-lat]);
    stage.classList.toggle('is-close',close);
    const dark=document.documentElement.dataset.appearance==='dark';
    // Cache radial lighting gradients across drag frames unless size, zoom, or appearance changes.
    const nextKey=`${w}:${h}:${close}:${dark}`;
    if(nextKey!==gradKey){
      gradKey=nextKey;
      const surface=(highlight, middle, limb)=>{
        const light = ctx.createRadialGradient(w/2-radius*.35, h/2-radius*.42, radius*.04, w/2, h/2, radius);
        light.addColorStop(0, highlight);
        light.addColorStop(.76, middle);
        light.addColorStop(1, limb);
        return light;
      };
      oceanGrad = dark ? surface('#4b4b4b','#252525','#101010') : surface('#587da3','#2a4c74','#192d4c');
      landGrad = dark ? surface('#b8b8b8','#808080','#555555') : surface('#e3eefc','#bbd0e7','#8da5c1');
    }
    const routeInk = dark ? '#a7def8' : '#2857cc';
    shape(sphere, oceanGrad);
    shape(land, landGrad);
    ctx.lineWidth = .55;
    shape(grid, null, dark ? '#ffffff30' : '#edf6ff50');
    ctx.lineWidth = 1.05;
    shape(sphere, null, dark ? '#ffffff73' : '#c9dcedeb');
    ctx.lineWidth = 3.5;
    shape(route, null, dark ? '#141414' : '#edf7ff');
    ctx.lineWidth = 1.85;
    ctx.strokeStyle = routeInk;
    ctx.stroke();
    pins.clear();label.hidden=true;label.textContent=places[selected].name;
    for(const [id,p] of Object.entries(places)){
      const point=[p.point[1],p.point[0]];
      if(geoDistance([lon,lat],point)>Math.PI/2)continue;
      const [x,y]=projection(point);
      if(close && Math.hypot(x-w/2,y-h/2)>Math.min(w,h)*.44)continue;
      pins.set(id,[x,y]);ctx.fillStyle=routeInk;
      ctx.beginPath();ctx.arc(x,y,id===selected?4:2.3,0,2*Math.PI);ctx.fill();
      if(id===selected){ctx.beginPath();ctx.arc(x,y,8,0,2*Math.PI);ctx.strokeStyle=dark?routeInk:'#e1f0ff';ctx.lineWidth=1.5;ctx.stroke();}
      if(id===selected){label.hidden=false;label.style.left=x+'px';label.style.top=y+'px';}
    }
    for (const route of Object.values(rail)) {
      const report = recentReport(route);
      const time = minutesAt(route) - (report?.delay || 0);
      if (report?.cancelled || time < route.start || time > route.end) continue;
      const point = position(route,time).point.slice().reverse();
      if (geoDistance([lon,lat],point)>Math.PI/2) continue;
      const [x,y]=projection(point);
      ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);
      ctx.fillStyle='#dc572b';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
      label.textContent=places[selected].name+' · '+route.number+' est.';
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
      if (!onTap?.(match) && match) onPick(match);
    }
    drag=null;
  };
  stage.onpointercancel=()=>{drag=null;};
  stage.addEventListener('keydown', e => {
    const turns = {ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8]};
    if (!turns[e.key]) return;
    e.preventDefault(); lon += turns[e.key][0]; lat = Math.max(-83, Math.min(83, lat + turns[e.key][1])); schedule();
  });
  setInterval(()=>{if(!document.hidden && stage.clientWidth && document.body.dataset.view==='globe-view')schedule();},15000);
  document.addEventListener('visibilitychange',schedule);
  stage.append(canvas);zoom.hidden=false;
  new ResizeObserver(entries=>{
    const box=entries[0]?.contentRect;
    stageW=box?box.width:stage.clientWidth;
    stageH=box?box.height:stage.clientHeight;
    schedule();
  }).observe(stage);
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  draw();
  return {focus};
}
