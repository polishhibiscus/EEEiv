import * as THREE from 'three';
import { places,legs } from './data/tripData.js';

const rad=Math.PI/180;
const colors=['#ff9a6d','#ffe3ab','#ffe16d','#e8bb91','#ff9cdd','#a6f8ef','#b9ffd2','#c6ffc2','#98e1ff','#ffb869'];
function geographic(lat,lon,r=1){
  return new THREE.Vector3(r*Math.cos(lat*rad)*Math.cos(lon*rad),r*Math.sin(lat*rad),-r*Math.cos(lat*rad)*Math.sin(lon*rad));
}
export async function mountGlobe(stage,onPick){
  const [texture,geometry]=await Promise.all([
    new THREE.TextureLoader().loadAsync('/assets/blue-marble.webp'),
    fetch('/assets/routes.json').then(r=>{if(!r.ok)throw Error('Routes unavailable');return r.json();})
  ]);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setClearColor(0,0);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.05,20);
  const sphere=new THREE.Mesh(new THREE.SphereGeometry(1,80,60),new THREE.MeshPhongMaterial({map:texture,shininess:7,specular:0x24333f}));
  scene.add(sphere,new THREE.AmbientLight(0xbddefb,.45));
  const light=new THREE.DirectionalLight(0xfff0dd,2.1);scene.add(light);
  for(const [i,leg] of legs.entries()){
    const points=[];
    for(const line of geometry.routes[leg.id].lines){
      for(let j=1;j<line.length;j++)points.push(geographic(...line[j-1],1.004),geographic(...line[j],1.004));
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:colors[i]})));
  }
  // A thin additive atmospheric shell follows the limb and leaves the surface legible.
  const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1.048,96,64),new THREE.ShaderMaterial({
    vertexShader:`varying vec3 normalView; varying vec3 viewDir;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);normalView=normalize(normalMatrix*normal);
      viewDir=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 normalView; varying vec3 viewDir;
      void main(){float d=abs(dot(normalize(normalView),normalize(viewDir)));
      float edge=smoothstep(0.,.19,d)*exp(-d*6.2);
      gl_FragColor=vec4(.36,.73,.95,edge*.85);}`,
    side:THREE.FrontSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  scene.add(atmosphere);
  let scrollPhase=0;
  const markers=new Map();
  for(const [id,place] of Object.entries(places)){
    const marker=new THREE.Mesh(new THREE.SphereGeometry(.010,10,8),new THREE.MeshBasicMaterial({color:0xffcf96}));
    marker.position.copy(geographic(...place.point,1.010));scene.add(marker);markers.set(id,marker);
  }
  const halo=new THREE.Mesh(new THREE.RingGeometry(.020,.027,40),new THREE.MeshBasicMaterial({color:0xff906e,side:THREE.DoubleSide}));
  scene.add(halo);
  const label=document.getElementById('globe-label'),zoom=document.getElementById('globe-zoom');
  let lat=20,lon=74,distance=3.40,close=false,selected='kottayam',drag,animation;
  function draw(){
    if(!stage.clientWidth||!stage.clientHeight)return;
    camera.position.copy(geographic(lat+scrollPhase*15,lon+scrollPhase*42,distance+scrollPhase*.72));
    camera.lookAt(0,0,0);camera.updateMatrixWorld();
    light.position.copy(geographic(lat+18,lon-63-scrollPhase*13,4));
    const position=markers.get(selected).position;
    const front=position.dot(camera.position.clone().sub(position))>0;
    const screen=position.clone().project(camera);
    label.hidden=!front||Math.abs(screen.x)>.9||Math.abs(screen.y)>.92;
    label.style.left=((screen.x+1)*50)+'%';label.style.top=((1-screen.y)*50)+'%';
    renderer.render(scene,camera);
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=38/Math.min(1,w/h);camera.updateProjectionMatrix();draw();
  }
  function focus(id,instant=false){
    selected=id;const place=places[id];
    label.textContent=place.name;halo.position.copy(geographic(...place.point,1.014));
    halo.lookAt(halo.position.clone().multiplyScalar(2));
    cancelAnimationFrame(animation);
    const startLat=lat,startLon=lon,startDist=distance;
    const endLat=close?place.point[0]:place.point[0]*.65+8;
    const delta=((place.point[1]-lon+540)%360+360)%360-180;
    const began=performance.now();
    function step(now){
      const t=instant||matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-began)/650);
      const eased=1-(1-t)**3;
      lat=startLat+(endLat-startLat)*eased;lon=startLon+delta*eased;
      distance=startDist+((close?1.76:3.40)-startDist)*eased;draw();
      if(t<1)animation=requestAnimationFrame(step);
    }
    step(began);
  }
  stage.append(renderer.domElement);resize();
  document.getElementById('earth-poster').hidden=true;
  zoom.hidden=false;
  zoom.onclick=()=>{close=!close;zoom.textContent=close?'Full globe':'Closer view';zoom.setAttribute('aria-pressed',String(close));focus(selected);};
  stage.onpointerdown=e=>{cancelAnimationFrame(animation);drag={x:e.clientX,y:e.clientY,lat,lon};stage.setPointerCapture(e.pointerId);};
  stage.onpointermove=e=>{
    if(!drag)return;
    const factor=close?.10:.32;
    lon=drag.lon-(e.clientX-drag.x)*factor;lat=THREE.MathUtils.clamp(drag.lat+(e.clientY-drag.y)*factor,-83,83);draw();
  };
  stage.onpointerup=e=>{
    if(drag && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
      const rect=stage.getBoundingClientRect();let best=18,match;
      for(const [id,m] of markers){
        if(m.position.dot(camera.position.clone().sub(m.position))<=0)continue;
        const v=m.position.clone().project(camera);
        const d=Math.hypot(e.clientX-rect.left-(1+v.x)*rect.width/2,e.clientY-rect.top-(1-v.y)*rect.height/2);
        if(d<best){best=d;match=id;}
      }
      if(match)onPick(match);
    }
    drag=null;
  };
  stage.onpointercancel=()=>{drag=null;};
  new ResizeObserver(resize).observe(stage);
  renderer.domElement.addEventListener('webglcontextlost',()=>{
    renderer.domElement.hidden=true;label.hidden=true;zoom.hidden=true;document.getElementById('earth-poster').hidden=false;
  });
  return {focus, setScroll(value){if(value!==scrollPhase){scrollPhase=value;draw();}}};
}
