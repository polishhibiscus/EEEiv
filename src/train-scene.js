import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const palette = new Map();
function paint(color) {
  if (!palette.has(color)) palette.set(color,new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.85}));
  return palette.get(color);
}
function solid(parent,geometry,color,x,y,z) {
  const mesh=new THREE.Mesh(geometry,paint(color));
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
function box(parent,color,x,y,z,w,h,d) {
  return solid(parent,new THREE.BoxGeometry(w,h,d),color,x,y,z);
}
// Each material draws once per moving assembly, including all carriage windows.
function batch(group) {
  const batches=new Map();
  for(const mesh of [...group.children]) {
    mesh.updateMatrix();
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrix);
    geometry.deleteAttribute('uv');
    const list=batches.get(mesh.material)||[];
    list.push(geometry);
    batches.set(mesh.material,list);
    group.remove(mesh);
    mesh.geometry.dispose();
  }
  for(const [material,list] of batches) {
    const mesh=new THREE.Mesh(mergeGeometries(list),material);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    group.add(mesh);
    list.forEach(g=>g.dispose());
  }
}
function height(x,z) {
  const back=Math.max(0,1-Math.abs(z+2.25)/1.95);
  const banks=Math.min(1,Math.max(0,(Math.abs(x+.38*Math.sin(z))-.65)/1.5));
  return .15+banks*(.28+.33*Math.abs(Math.sin(x*.8+z*.62)))+
    back*(.7+1.8*Math.max(0,1-Math.abs(x+2.8)/2.1)+2.4*Math.max(0,1-Math.abs(x-.7)/2.15)+1.5*Math.max(0,1-Math.abs(x-4.2)/1.5)+.23*Math.sin(2*x-z));
}
function landscape(group) {
  const colors=['#8caa79','#71996e','#5a8664','#8da686','#bbbf97','#e9e5c9'];
  const vertices=[],tints=[];
  function face(points) {
    const average=points.reduce((sum,p)=>sum+p[1],0)/3;
    const c=new THREE.Color(colors[Math.min(colors.length-1,Math.floor(average*1.8))]);
    c.offsetHSL(0,0,.025*Math.sin(points[0][0]*7+points[0][2]));
    for(const point of points){vertices.push(...point);tints.push(c.r,c.g,c.b);}
  }
  const point=(i,j)=>{const x=-5.5+i*.5,z=-3+j*.5;return [x,height(x,z),z];};
  for(let i=0;i<22;i++)for(let j=0;j<12;j++){
    const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1);
    face([a,c,b]);face([c,d,b]);
    for(const [edge,on] of [[[a,b],j===0],[[d,c],j===11],[[c,a],i===0],[[b,d],i===21]]) {
      if(!on) continue;
      const [u,v]=edge,U=[u[0],0,u[2]],V=[v[0],0,v[2]];
      face([u,v,U]);face([U,v,V]);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));g.computeVertexNormals();
  const terrain=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide}));
  terrain.castShadow=true;terrain.receiveShadow=true;
  const water=new THREE.Shape();
  for(let i=0;i<=24;i++){const z=-3+i/4;const x=-.38*Math.sin(z)-.77; if(!i)water.moveTo(x,-z);else water.lineTo(x,-z);}
  for(let i=24;i>=0;i--){const z=-3+i/4;water.lineTo(-.38*Math.sin(z)+.77,-z);}
  solid(group,new THREE.ShapeGeometry(water),'#509d99',0,.23,0).rotation.x=-Math.PI/2;
  box(group,'#334e46',0,-.20,0,11.14,.4,6.14);
  box(group,'#ba9462',0,-.42,0,11.08,.055,6.08);
  return terrain;
}
function bridge(group) {
  for(let i=0;i<9;i++) {
    const arch=new THREE.Shape();
    arch.moveTo(-.62,0);arch.lineTo(-.46,0);arch.lineTo(-.46,.81);
    arch.absarc(0,.81,.46,Math.PI,0,true);arch.lineTo(.46,0);
    arch.lineTo(.62,0);arch.lineTo(.62,1.47);arch.lineTo(-.62,1.47);arch.closePath();
    solid(group,new THREE.ExtrudeGeometry(arch,{depth:.56,bevelEnabled:false,curveSegments:12}),'#bb9675',(i-4)*1.22,0,.43);
  }
  box(group,'#7c6450',0,1.5,.71,11.05,.11,.82);
  for(let i=-43;i<=43;i++)box(group,'#775c46',i*.125,1.58,.71,.055,.052,.48);
  for(const z of [.53,.89])box(group,'#414a47',0,1.64,z,11,.055,.043);
}
function rollingStock(train) {
  for(let i=0;i<4;i++){
    const x=(1.5-i)*1.72,engine=i===0;
    const body=engine?'#305f65':'#a04434';
    box(train,'#2a3636',x,1.78,.71,1.68,.14,.51);
    box(train,body,x,2.04,.71,1.60,.47,.54);
    box(train,'#dcc595',x,1.99,.71,1.61,.07,.55);
    box(train,'#52635f',x,2.30,.71,1.65,.10,.57);
    for(const side of [-1,1]){
      const z=.71+side*.274;
      for(let j=0;j<(engine?3:7);j++){
        const wx=engine?x+.57-j*.18:x-.61+j*.2;
        box(train,'#263f44',wx,2.145,z,.125,.155,.026);
      }
      if(engine)for(let j=0;j<7;j++)box(train,'#173f43',x-.65+j*.09,2.13,z,.034,.19,.025);
      for(const offset of [-.55,-.38,.38,.55]){
        const wheel=solid(train,new THREE.CylinderGeometry(.113,.113,.05,12),'#243132',x+offset,1.74,.71+side*.19);
        wheel.rotation.x=Math.PI/2;
      }
    }
    if(engine){
      box(train,'#e1cc9e',x+.81,2.14,.71,.035,.22,.52);
      for(const z of [.58,.84])box(train,'#233d45',x+.836,2.16,z,.025,.14,.18);
      box(train,'#ead998',x+.85,2.02,.71,.025,.075,.14);
      box(train,'#354742',x-.22,2.41,.71,.12,.14,.14);
    }
  }
}
function trees(group) {
  for(let i=1;i<90;i++){
    const x=5.25*Math.sin(i*57.37),z=2.8*Math.sin(i*31.29);
    if(Math.abs(x)<1.45||Math.abs(z-.71)<.67||height(x,z)>2.3)continue;
    const h=.44+.52*(.5+.5*Math.sin(i*8.7)),y=height(x,z);
    box(group,'#66563e',x,y+.1,z,.055,.24,.055);
    for(let k=0;k<2;k++)solid(group,new THREE.ConeGeometry(h*(.31-.07*k),h*.78,7),
      k?'#345f50':'#426c53',x,y+h*(.44+.32*k),z);
  }
}
export function mountTrain(stage) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setClearColor(0,0);
  const scene=new THREE.Scene(),base=new THREE.Group(),train=new THREE.Group();
  const bridgeGroup=new THREE.Group();
  const terrain=landscape(base);bridge(bridgeGroup);batch(bridgeGroup);trees(base);rollingStock(train);batch(base);batch(train);
  scene.add(base,terrain,bridgeGroup,train,new THREE.HemisphereLight(0xfff6d9,0xc1c7ae,2));
  const sun=new THREE.DirectionalLight(0xffe5bb,2.6);
  sun.position.set(-6,12,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:8,bottom:-8});sun.shadow.normalBias=.018;
  scene.add(sun);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.15}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.47;floor.receiveShadow=true;scene.add(floor);
  const camera=new THREE.OrthographicCamera(-7,7,5,-5,.1,80);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let angle = .41;
  let phase = 0;
  let running = false;
  let lift = null;
  let drag = null;
  let lastRunTime;
  let frame = 0;
  let visible = true;
  let contextLost = false;
  let width = 0;
  let height = 0;
  let cameraDirty = true;

  function draw() {
    if (cameraDirty) {
      const aspect = width / height;
      const half = Math.max(4.4, 6.65 / aspect);
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.position.set(17 * Math.sin(angle), 9.1, 17 * Math.cos(angle));
      camera.lookAt(0, .85, 0);
      camera.updateProjectionMatrix();
      cameraDirty = false;
    }
    renderer.render(scene, camera);
  }

  function schedule() {
    if (!frame && visible && !document.hidden && !contextLost && width && height
        && (running || lift || cameraDirty)) {
      frame = requestAnimationFrame(renderFrame);
    }
  }

  function renderFrame(now) {
    frame = 0;
    if (!visible || document.hidden || contextLost) return;

    if (running) {
      phase += Math.min((now - (lastRunTime ?? now)) / 1000, .05) * .6;
      lastRunTime = now;
      train.position.x = 1.89 * Math.sin(phase);
    }
    if (lift) {
      const t = reducedMotion.matches ? 1 : Math.min(1, (now - lift.began) / 650);
      train.position.y = lift.start + (lift.target - lift.start) * (1 - (1 - t) ** 3);
      bridgeGroup.position.y = train.position.y * .55;
      if (t === 1) lift = null;
    }
    draw();
    schedule();
  }

  function resize() {
    const nextWidth = stage.clientWidth;
    const nextHeight = stage.clientHeight;
    if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height)) return;
    width = nextWidth;
    height = nextHeight;
    renderer.setSize(width, height, false);
    cameraDirty = true;
    schedule();
  }

  function updateVisibility() {
    if (!visible || document.hidden || contextLost) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastRunTime = undefined;
      return;
    }
    schedule();
  }

  stage.append(renderer.domElement);
  resize();
  if (frame) {
    cancelAnimationFrame(frame);
    frame = 0;
    draw();
  }
  document.getElementById('train-poster').hidden = true;
  document.getElementById('scene-hint').textContent = 'Drag to rotate';
  document.getElementById('scene-controls').hidden = false;
  document.getElementById('turn-scene').onclick = () => {
    angle += Math.PI / 6;
    cameraDirty = true;
    schedule();
  };
  document.getElementById('run-train').onclick = event => {
    running = !running;
    lastRunTime = running ? performance.now() : undefined;
    event.currentTarget.setAttribute('aria-pressed', String(running));
    event.currentTarget.textContent = running ? 'Pause train' : 'Run train';
    schedule();
  };
  document.getElementById('lift-model').onclick = event => {
    const raised = event.currentTarget.getAttribute('aria-pressed') !== 'true';
    event.currentTarget.setAttribute('aria-pressed', String(raised));
    event.currentTarget.textContent = raised ? 'Assemble' : 'Lift layers';
    lift = { start: train.position.y, target: raised ? 1.5 : 0, began: performance.now() };
    schedule();
  };
  stage.onpointerdown = event => {
    drag = { x: event.clientX, angle };
    stage.setPointerCapture(event.pointerId);
  };
  stage.onpointermove = event => {
    if (!drag) return;
    angle = drag.angle + (event.clientX - drag.x) * .008;
    cameraDirty = true;
    schedule();
  };
  stage.onpointerup = stage.onpointercancel = () => { drag = null; };
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateVisibility();
  }).observe(stage);
  document.addEventListener('visibilitychange', updateVisibility);
  renderer.domElement.addEventListener('webglcontextlost', () => {
    contextLost = true;
    updateVisibility();
    renderer.domElement.hidden = true;
    document.getElementById('train-poster').hidden = false;
    document.getElementById('scene-controls').hidden = true;
    document.getElementById('scene-hint').textContent = 'Railway diorama';
  });
}
