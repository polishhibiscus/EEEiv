import {geoOrthographic,geoPath,geoGraticule10,geoDistance} from 'd3-geo';
import {places} from './data/tripData.js';

// Orthographic canvas rendering keeps the stop picker and rotation usable on non-WebGL devices.
export async function mountGlobe(stage,onPick){
  const [land,geometry]=await Promise.all(['natural-earth','routes'].map(async name=>{
    const response=await fetch('/assets/'+name+'.json');
    if(!response.ok)throw Error(name);
    return response.json();
  }));
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable');
  const projection=geoOrthographic().clipAngle(90),path=geoPath(projection,ctx);
  const grid=geoGraticule10(),sphere={type:'Sphere'};
  const route={type:'MultiLineString',coordinates:Object.values(geometry.routes).flatMap(r=>r.lines).map(line=>line.map(([lat,lon])=>[lon,lat]))};
  const label=document.getElementById('globe-label'),zoom=document.getElementById('globe-zoom');
  let selected='kottayam',lat=21,lon=75,close=false,drag,frame;
  const pins=new Map();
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
    projection.translate([w/2,h/2]).scale(Math.min(w,h)*(close?1.65:.47)).rotate([-lon,-lat]);
    const dark=document.documentElement.dataset.appearance==='dark';
    const ocean=ctx.createRadialGradient(w*.42,h*.32,1,w*.53,h*.50,h*.55);
    ocean.addColorStop(0,dark?'#393939':'#718f9c');ocean.addColorStop(.54,dark?'#242424':'#38596d');ocean.addColorStop(1,dark?'#090909':'#182e43');
    const routeInk=dark?'#8fddc5':'#ffbf5b';
    shape(sphere,ocean);shape(land,dark?'#787878':'#bdcfd0');ctx.lineWidth=.55;shape(grid,null,dark?'#ffffff40':'#f6fcf97a');
    ctx.lineWidth=1.4;shape(sphere,null,dark?'#ffffff9c':'#effaf5d9');
    ctx.lineWidth=1.7;shape(route,null,routeInk);pins.clear();label.hidden=true;
    for(const [id,p] of Object.entries(places)){
      const point=[p.point[1],p.point[0]];
      if(geoDistance([lon,lat],point)>Math.PI/2)continue;
      const [x,y]=projection(point);pins.set(id,[x,y]);ctx.fillStyle=routeInk;
      ctx.beginPath();ctx.arc(x,y,id===selected?4:2.3,0,2*Math.PI);ctx.fill();
      if(id===selected){ctx.beginPath();ctx.arc(x,y,8,0,2*Math.PI);ctx.strokeStyle=dark?routeInk:'#ffce7b';ctx.lineWidth=1.5;ctx.stroke();}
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
  draw();return {focus};
}
