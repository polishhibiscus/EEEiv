import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Positive X is the train's direction of travel throughout the shot.
export function trackZ(x) { return 8 * Math.sin(x / 76) + 2.8 * Math.sin(x / 37); }
const material = (color, extra = {}) => new T.MeshStandardMaterial({color, roughness:.83, ...extra});
const steel = material(0x495251,{metalness:.32});
const roof = material(0x8d9799,{metalness:.17, roughness:.58});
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
function mountLocomotive(scene,model,railTop) {
  const bounds=new T.Box3().setFromObject(model);
  const group=new T.Group();
  model.position.x=-(bounds.min.x+bounds.max.x)/2;
  model.position.y=railTop-bounds.min.y;
  group.add(model);
  scene.add(group);

  // The supplied GLB has separate body, suspension and axle nodes.
  const wheels=[], body=new T.Group(), locomotive=model.children[0];
  for(const part of [...locomotive.children]){
    if(/^(Body|Roof|Cab|Raised|Folded)/.test(part.name)) body.add(part);
  }
  locomotive.add(body);
  model.traverse(part=>{
    if(part.name.startsWith('Wheelset_')) wheels.push(part);
    if(part.isMesh) {
      part.castShadow=true;
      part.receiveShadow=true;
    }
  });
  return {group,body,wheels,len:bounds.max.x-bounds.min.x,radius:.556};
}

export function makeTrain(scene,model,coachTexture,railTop) {
  const tyre=material(0xffffff,{map:tyreMap(),metalness:.3});
  const coach=material(0xffffff,{map:coachTexture});
  const cars=[mountLocomotive(scene,model,railTop)];
  for(let i=0;i<6;i++){
    const len=22.4;
    const group=new T.Group(), body=new T.Group(), wheels=[];
    scene.add(group);group.add(body);
    box(body,[steel,steel,roof,frame,coach,coach],0,2.68,0,len,2.76,3.13);
    box(body,frame,0,1.19,0,len+.14,.29,3.02);
    box(body,steel,0,.92,0,len*.75,.54,2.05);
    const section=new T.Shape();
    section.moveTo(-1.565,0);section.quadraticCurveTo(-1.44,.36,0,.37);
    section.quadraticCurveTo(1.45,.36,1.565,0);section.closePath();
    const arch=new T.ExtrudeGeometry(section,{depth:len,bevelEnabled:false,curveSegments:8});
    arch.rotateY(Math.PI/2);mesh(body,arch,roof,-len/2,4.06,0);
    box(body,frame,-len/2-.25,2.37,0,.48,2.4,1.87);
    for(const x of [-5.3,5.3]) box(body,roof,x,4.45,0,3.1,.24,1.85);
    box(body,frame,len/2+.23,.98,0,.6,.3,.32);
    for(const x of [-len*.32,len*.32]) {
      box(body,steel,x,.72,0,3.5,.41,2.37);
      for(const delta of [-1.13,1.13]) {
        const wheel=mesh(group,new T.CylinderGeometry(.505,.505,2.06,18),[frame,tyre,tyre],x+delta,railTop+.505,0);
        wheel.geometry.rotateX(Math.PI/2);
        wheels.push(wheel);
      }
      for(const z of [-1.12,1.12]) for(const dx of [-.75,.75])
        box(body,frame,x+dx,.94,z,.43,.35,.22);
    }
    bake(body);
    cars.push({group,body,wheels,len,radius:.505});
  }
  // Contact under each coach stays attached to the ballast beyond the
  // directional light's limited shadow-map coverage.
  const shade=document.createElement('canvas');
  shade.width=64;shade.height=32;
  const ctx=shade.getContext('2d');
  ctx.scale(32,16);
  const falloff=ctx.createRadialGradient(1,1,.15,1,1,1);
  falloff.addColorStop(0,'rgba(17,19,18,.45)');
  falloff.addColorStop(.72,'rgba(17,19,18,.28)');
  falloff.addColorStop(1,'rgba(17,19,18,0)');
  ctx.fillStyle=falloff;ctx.fillRect(0,0,2,2);
  const contactMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false});
  for(const {group,len} of cars) {
    const contact=new T.Mesh(new T.PlaneGeometry(len+1.2,3.3).rotateX(-Math.PI/2),contactMaterial);
    contact.position.y=.054;
    group.add(contact);
  }
  return (distance,seconds)=>{
    let nose=distance;
    for(const {group,body,wheels,len,radius} of cars) {
      const rear=nose-len, center=(nose+rear)/2;
      // The rigid body follows the chord between its bogies on curved rail.
      const pivot=len*.32;
      const frontZ=trackZ(center+pivot), rearZ=trackZ(center-pivot);
      group.position.set(center,0,(frontZ+rearZ)/2);
      group.rotation.y=-Math.atan2(frontZ-rearZ,2*pivot);
      const cadence=distance*1.8+rear*.3;
      body.position.y=.014*Math.sin(cadence)+.009*Math.sin(2.4*seconds+rear*.12);
      body.rotation.z=.0012*Math.sin(.68*distance+rear*.12+1.9*seconds);
      body.rotation.x=.0017*Math.sin(1.6*seconds+rear*.07);
      wheels.forEach(w=>w.rotation.z=-distance/radius);
      nose=rear-.62;
    }
  };
}
