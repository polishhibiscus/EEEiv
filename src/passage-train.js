import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Positive X is the train's direction of travel throughout the shot.
export function trackZ(x) { return 8 * Math.sin(x / 76) + 2.8 * Math.sin(x / 37); }
const material = (color, extra = {}) => new T.MeshStandardMaterial({color, roughness:.83, ...extra});
const steel = material(0x495251,{metalness:.32});
const roof = material(0x8d9799,{metalness:.17, roughness:.58});
const coachRoof = material(0x87918d,{metalness:.22});
const frame = material(0x292f30);
function mesh(parent,geometry,mat,x,y,z) {
  const part = new T.Mesh(geometry,mat);
  part.position.set(x,y,z);
  parent.add(part);
  part.castShadow = true;
  part.receiveShadow = true;
  return part;
}
function box(parent,mat,x,y,z,length,height,width) {
  return mesh(parent,new T.BoxGeometry(length,height,width),mat,x,y,z);
}
function rod(parent,a,b,radius,mat) {
  const start=new T.Vector3(...a),end=new T.Vector3(...b);
  const offset=end.clone().sub(start);
  const part=mesh(parent,new T.CylinderGeometry(radius,radius,offset.length(),6),mat,0,0,0);
  part.position.copy(start.addScaledVector(offset,.5));
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),offset.normalize());
}
// Bake fixed details by material once. Only one set of wheels and one body per car move.
function bake(group) {
  const batches=new Map();
  for(const part of [...group.children]) {
    if (!part.isMesh || Array.isArray(part.material)) continue;
    part.updateMatrix();
    const g=part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    g.applyMatrix4(part.matrix);
    const list=batches.get(part.material) || [];
    list.push(g); batches.set(part.material,list);
    group.remove(part); part.geometry.dispose();
  }
  for(const [mat,parts] of batches) {
    mesh(group,mergeGeometries(parts),mat,0,0,0);
    parts.forEach(g=>g.dispose());
  }
}
function tyreMap() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const g=canvas.getContext('2d');g.translate(48,48);
  for(const [r,col] of [[48,'#7e8581'],[44,'#282c2d'],[35,'#505555'],[27,'#393d3d'],[12,'#9b9e90']]) {
    g.beginPath();g.fillStyle=col;g.arc(0,0,r,0,Math.PI*2);g.fill();
  }
  for(let i=0;i<8;i++){g.rotate(Math.PI/4);g.fillStyle='#656b68';g.fillRect(12,-2,22,4);}
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
// WAP-7 dimensions in metres. The coupler length, 3.10 m width and
// 3.70 m bogie wheelbase follow the Indian Railways technical tables.
const WAP7 = { length:20.562, shell:19.28, width:3.10, bogieCentre:6, axleSpacing:1.85, wheelRadius:.546 };
const wheelRailHeight = .16;
const sill = 1.27, crown = 4.10;
const windscreenRake = .32;
const darkIron = material(0x292c2b, {roughness:.76, metalness:.2});
const castIron = material(0x4d504c, {roughness:.65, metalness:.3});
const bufferRim = material(0xb8bab2, {roughness:.56, metalness:.32});
const glass = material(0x42545d, {roughness:.24, metalness:.10});
const screenGrille = material(0x606763, {roughness:.67, metalness:.32});
const gasket = material(0x1d2325, {roughness:.9});
const lens = material(0xd9d5b8, {roughness:.34, metalness:.22});
const marker = material(0x7d221d, {roughness:.34});
const pantograph = material(0xc7972b, {roughness:.56, metalness:.25});

function noseX(y) {
  const shoulder = T.MathUtils.smoothstep(y,3.62,crown);
  return WAP7.shell/2 - windscreenRake*Math.max(0,y-2.55) - .22*shoulder;
}

function wap7Shell(parent, side, cab) {
  const levels = [sill,1.48,2.17,2.44,2.55,2.91,3.24,3.62,3.72,3.83,3.93,4.01,4.067,crown];
  const subdivisions = 6;
  const cornerPoints = subdivisions+1;
  const count = 4*cornerPoints;
  const positions = [], panels = [[],[],[],[],[]];
  const materials = [cab,cab,side,side,roof];
  for(const y of levels) {
    const shoulder = T.MathUtils.smoothstep(y,3.62,crown);
    const halfWidth = WAP7.width/2 - .30*shoulder - .03*T.MathUtils.smoothstep(y,2.55,3.62);
    const radius = .245+.07*shoulder, end = noseX(y);
    for(const [xSign,zSign] of [[1,-1],[1,1],[-1,1],[-1,-1]]) {
      for(let i=0;i<=subdivisions;i++){
        const angle=(xSign===zSign?i:subdivisions-i)*Math.PI/(2*subdivisions);
        positions.push(xSign*(end-radius+radius*Math.cos(angle)),y,
          zSign*(halfWidth-radius+radius*Math.sin(angle)));
      }
    }
  }
  function triangle(a,b,c,face){
    panels[face].push(a,b,c);
  }
  for(let i=0;i<levels.length-1;i++){
    for(let j=0;j<count;j++){
      const a=i*count+j, b=i*count+(j+1)%count;
      const positiveSide=cornerPoints*2-1, negativeSide=count-1;
      const panel=j===positiveSide?2:j===negativeSide?3:j<positiveSide?0:1;
      triangle(a,a+count,b,panel);
      triangle(b,a+count,b+count,panel);
    }
  }
  const rim=(levels.length-1)*count;
  positions.push(0,crown,0);
  for(let j=0;j<count;j++) triangle(rim+count,rim+(j+1)%count,rim+j,4);
  const indexed=new T.BufferGeometry();
  indexed.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  indexed.setIndex(panels.flat());
  indexed.computeVertexNormals();
  const shell=indexed.toNonIndexed();
  indexed.dispose();
  const uv=[],vertices=shell.attributes.position;
  let start=0;
  for(const [face,indices] of panels.entries()){
    shell.addGroup(start,indices.length,face);
    for(let i=start;i<start+indices.length;i++){
      const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
      const u=face<2 ? .5+(face===0?-z:z)/WAP7.width : .5+(face===3?-x:x)/WAP7.shell;
      uv.push(u,(y-sill)/(crown-sill));
    }
    start+=indices.length;
  }
  shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  mesh(parent,shell,materials,0,0,0);
}

function frontDetails(end){
  function plate(y,z){
    const panel=new T.Group();
    panel.position.set(noseX(y),y,z);
    if(y>2.55) panel.rotation.z=Math.atan(windscreenRake);
    end.add(panel);
    return panel;
  }
  function glazedPanel(parent,mat,x,width,height,radius){
    const shape=new T.Shape(), w=width/2,h=height/2,r=radius;
    shape.moveTo(-w+r,-h);
    shape.lineTo(w-r,-h);shape.quadraticCurveTo(w,-h,w,-h+r);
    shape.lineTo(w,h-r);shape.quadraticCurveTo(w,h,w-r,h);
    shape.lineTo(-w+r,h);shape.quadraticCurveTo(-w,h,-w,h-r);
    shape.lineTo(-w,-h+r);shape.quadraticCurveTo(-w,-h,-w+r,-h);
    const panel=new T.ExtrudeGeometry(shape,{depth:.019,bevelEnabled:false,curveSegments:4});
    panel.rotateY(Math.PI/2);
    mesh(parent,panel,mat,x,0,0);
  }
  function disc(parent,mat,centre,y,z,radius,depth){
    const geo=new T.CylinderGeometry(radius,radius,depth,20);
    geo.rotateZ(-Math.PI/2);
    mesh(parent,geo,mat,centre,y,z);
  }
  for(const z of [-.707,.707]){
    const window=plate(3.22,z);
    glazedPanel(window,bufferRim,.015,1.18,.85,.11);
    glazedPanel(window,gasket,.035,1.117,.789,.092);
    glazedPanel(window,glass,.054,1.02,.693,.071);
    for(let i=-6;i<=6;i++){
      box(window,screenGrille,.085,0,i*.078,.021,.695,.014);
    }
    for(const y of [-.23,.23]) box(window,screenGrille,.087,y,0,.026,.014,1.018);
    rod(window,[.121,-.338,-.34],[.123,.13,.13],.017,gasket);
    rod(window,[.128,-.05,-.03],[.128,.236,.21],.022,gasket);
  }
  const lamps=plate(2.325,0);
  box(lamps,castIron,.04,0,0,.075,.274,.49);
  for(const z of [-.124,.124]){
    disc(lamps,bufferRim,.092,0,z,.098,.044);
    disc(lamps,lens,.119,0,z,.070,.019);
  }
  for(const z of [-1.13,1.13]){
    box(lamps,bufferRim,.031,-.035,z,.043,.372,.19);
    disc(lamps,lens,.076,.038,z,.046,.029);
    disc(lamps,marker,.078,-.12,z,.050,.03);
  }
  const endBeam=noseX(1.31);
  box(end,darkIron,endBeam+.048,1.25,0,.22,.225,3.01);
  for(const z of [-1,1]){
    disc(end,darkIron,endBeam+.295,1.125,z,.129,.50);
    disc(end,bufferRim,endBeam+.514,1.125,z,.228,.085);
    disc(end,darkIron,endBeam+.565,1.125,z,.158,.020);
    const hose=[[endBeam+.11,1.1,z*.69],[endBeam+.27,.58,z*.53],[endBeam+.40,.54,z*.28]];
    rod(end,hose[0],hose[1],.033,darkIron);
    rod(end,hose[1],hose[2],.033,darkIron);
    disc(end,marker,endBeam+.39,.56,z*.27,.045,.105);
  }
  // Coupler pocket and open pilot bars sit in front of the first wheelset.
  box(end,castIron,endBeam+.34,.99,0,.48,.22,.31);
  box(end,darkIron,WAP7.length/2-.115,.99,.075,.23,.16,.33);
  for(const z of [-1.28,1.28]) {
    rod(end,[endBeam-.35,.91,z],[endBeam+.30,.27,z*.79],.057,darkIron);
  }
  for(let i=-6;i<=6;i++){
    const z=i*.16;
    rod(end,[endBeam-.335,.84,z],[endBeam+.31,.29,z],.025,darkIron);
  }
  for(const [x,y,w] of [[-.30,.81,2.51],[-.12,.64,2.34],[.10,.46,2.15],[.31,.28,2.085]])
    box(end,darkIron,endBeam+x,y,0,.071,.041,w);
  for(const z of [-.64,.64]){
    rod(end,[8.35,4.07,z],[8.58,4.225,z],.051,darkIron);
    const horn=new T.CylinderGeometry(.037,.086,.21,10);
    horn.rotateZ(Math.PI/2);
    mesh(end,horn,darkIron,8.69,4.24,z);
  }
}

function wap7Roof(body){
  box(body,castIron,0,4.129,0,7.9,.12,1.18);
  box(body,roof,1.05,4.23,0,1.16,.16,.78);
  for(const z of [-.66,.66]) for(const x of [-3.42,-1.64,2.36,3.45])
    rod(body,[x,4.11,z],[x,4.29,z],.077,bufferRim);
  rod(body,[-5.75,4.28,.64],[5.77,4.28,.64],.035,pantograph);
  for(const x of [-5.72,5.72]){
    const raised=x<0,h=raised?5.72:4.43,knee=raised?5.11:4.34;
    box(body,castIron,x,4.157,0,1.98,.13,1.38);
    for(const z of [-.5,.5]){
      rod(body,[x-.75,4.27,z],[x+.84,knee,z*.8],.049,pantograph);
      rod(body,[x+.84,knee,z*.8],[x-.48,h,z*.74],.039,pantograph);
      rod(body,[x-.55,4.28,z*.89],[x+.69,knee,z*.7],.024,darkIron);
    }
    rod(body,[x-.48,h,-.89],[x-.48,h,.89],.033,castIron);
    rod(body,[x-.64,h-.018,-.91],[x-.64,h-.018,.91],.023,castIron);
  }
}

function wap7RunningGear(group,body,tyre,wheels){
  const y=wheelRailHeight+WAP7.wheelRadius;
  box(body,darkIron,0,1.235,0,19.18,.22,2.96);
  box(body,castIron,0,1.008,0,7.15,.45,2.12);
  const wheelFace=[darkIron,tyre,tyre];
  for(const z of [-1.20,1.20]){
    rod(body,[-4.32,.88,z],[4.32,.88,z],.055,castIron);
    box(body,darkIron,-2.22,1.03,z,1.19,.42,.32);
    box(body,castIron,2.47,.99,z,.83,.38,.29);
    for(const x of [-3.9,-.93,1.7,3.86])
      box(body,castIron,x,.96,z,.15,.31,.26);
  }
  for(const pivot of [-WAP7.bogieCentre,WAP7.bogieCentre]){
    for(const z of [-1,1]){
      box(body,darkIron,pivot,.96,z*1.083,4.68,.23,.265);
      box(body,castIron,pivot,1.098,z*1.176,2.75,.135,.24);
    }
    for(const offset of [-WAP7.axleSpacing,0,WAP7.axleSpacing]){
      const x=pivot+offset;
      for(const z of [-.84,.84]){
        const geo=new T.CylinderGeometry(WAP7.wheelRadius,WAP7.wheelRadius,.165,26);
        geo.rotateX(Math.PI/2);
        wheels.push(mesh(group,geo,wheelFace,x,y,z));
        const outside=Math.sign(z);
        box(body,castIron,x,y,z+outside*.233,.30,.225,.24);
        for(let j=0;j<3;j++)
          box(body,darkIron,x,y+.16+j*.041,z+outside*.29,.242,.019,.247);
        rod(body,[x-.48,y+.37,z+outside*.295],[x+.18,y+.10,z+outside*.325],.034,castIron);
      }
    }
  }
  for(const z of [-1.23,1.23]) for(const x of [-7.62,7.62])
    for(let i=0;i<3;i++)
      box(body,castIron,x,.74+i*.173,z+Math.sign(z)*i*.042,.59,.052,.34);
}

export function makeTrain(scene,textures) {
  const tyre=material(0xffffff,{map:tyreMap(),metalness:.3});
  const side=material(0xffffff,{map:textures.engine, roughness:.53});
  const cab=material(0xffffff,{map:textures.cab, roughness:.53});
  const coach=material(0xffffff,{map:textures.coach});
  const cars=[];
  for(let i=0;i<7;i++) {
    const engine=i===0, len=engine?WAP7.length:22.4;
    const group=new T.Group(), body=new T.Group(), wheels=[];
    scene.add(group);group.add(body);
    if(engine){
      wap7Shell(body,side,cab);
      wap7Roof(body);
      wap7RunningGear(group,body,tyre,wheels);
      for(const angle of [0,Math.PI]){
        const end=new T.Group();
        end.rotation.y=angle;
        frontDetails(end);
        // Move the fixed details to body space so the draw-call batching includes them.
        end.updateMatrixWorld(true);
        const parts=[];
        end.traverse(part=>{if(part.isMesh)parts.push(part);});
        for(const part of parts) body.attach(part);
      }
    } else {
      box(body,[steel,steel,coachRoof,frame,coach,coach],0,2.68,0,len,2.76,3.13);
      box(body,frame,0,1.19,0,len+.14,.29,3.02);
      box(body,steel,0,.92,0,len*.75,.54,2.05);
      const section=new T.Shape();
      section.moveTo(-1.565,0);section.quadraticCurveTo(-1.44,.36,0,.37);
      section.quadraticCurveTo(1.45,.36,1.565,0);section.closePath();
      const arch=new T.ExtrudeGeometry(section,{depth:len,bevelEnabled:false,curveSegments:8});
      arch.rotateY(Math.PI/2);mesh(body,arch,coachRoof,-len/2,4.06,0);
      box(body,frame,-len/2-.25,2.37,0,.48,2.4,1.87);
      for(const x of [-5.3,5.3]) box(body,coachRoof,x,4.45,0,3.1,.24,1.85);
      box(body,frame,len/2+.23,.98,0,.6,.3,.32);
      for(const x of [-len*.32,len*.32]) {
        box(body,steel,x,.72,0,3.5,.41,2.37);
        for(const delta of [-1.13,1.13]) {
          const wheel=mesh(group,new T.CylinderGeometry(.505,.505,2.06,18),[frame,tyre,tyre],x+delta,.59,0);
          wheel.geometry.rotateX(Math.PI/2);
          wheels.push(wheel);
        }
        for(const z of [-1.12,1.12]) for(const dx of [-.75,.75])
          box(body,frame,x+dx,.94,z,.43,.35,.22);
      }
    }
    bake(body);
    cars.push({group,body,wheels,len,radius:engine?WAP7.wheelRadius:.505});
  }
  return distance=>{
    let nose=distance;
    for(const {group,body,wheels,len,radius} of cars) {
      const rear=nose-len, dx=len, dz=trackZ(nose)-trackZ(rear);
      group.position.set((nose+rear)/2,0,(trackZ(nose)+trackZ(rear))/2);
      group.rotation.y=-Math.atan2(dz,dx);
      body.position.y=.022*Math.sin(distance*1.8+rear*.3);
      body.rotation.z=.0014*Math.sin(.68*distance+rear*.12);
      wheels.forEach(w=>w.rotation.z=-distance/radius);
      nose=rear-.62;
    }
  };
}
