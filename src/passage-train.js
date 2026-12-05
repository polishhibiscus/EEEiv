import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Positive X is the train's direction of travel throughout the shot.
export function trackZ(x) { return 8 * Math.sin(x / 76) + 2.8 * Math.sin(x / 37); }
const material = (color, extra = {}) => new T.MeshStandardMaterial({color, roughness:.83, ...extra});
const steel = material(0x495251,{metalness:.32});
const roof = material(0x87918d,{metalness:.22});
const frame = material(0x292f30);
const brass = material(0xbca883);
const ivory = material(0xd8cbad);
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
// The WAP-7 cab face is almost upright below the red band. Above the
// band the windscreen rakes back to a narrower roof at both driving ends.
function cabShell(length) {
  const geometry=new T.BoxGeometry(length,2.76,3.13,32,12,10);
  const points=geometry.attributes.position;
  for(let i=0;i<points.count;i++) {
    const x=points.getX(i), y=points.getY(i), z=points.getZ(i);
    const end=T.MathUtils.smoothstep(Math.abs(x),length/2-1.75,length/2);
    const rake=Math.max(0,y+.21)*.41;
    const corner=Math.max(0,Math.abs(z)-1.18)*.62;
    points.setXYZ(i,x-Math.sign(x)*end*(rake+corner),y,
      z*(1-end*.074-.024*Math.max(0,y)));
  }
  geometry.computeVertexNormals();
  return geometry;
}
export function makeTrain(scene,textures) {
  const tyre=material(0xffffff,{map:tyreMap(),metalness:.3});
  const side=material(0xffffff,{map:textures.engine});
  const cab=material(0xffffff,{map:textures.cab});
  const coach=material(0xffffff,{map:textures.coach});
  const pantograph=material(0xd6ac38,{metalness:.28});
  const cars=[];
  for(let i=0;i<7;i++) {
    const engine=i===0, len=engine?20.55:22.4, group=new T.Group(), body=new T.Group(), wheels=[];
    scene.add(group);group.add(body);
    if(engine) mesh(body,cabShell(len),[cab,cab,roof,frame,side,side],0,2.68,0);
    else box(body,[steel,steel,roof,frame,coach,coach],0,2.68,0,len,2.76,3.13);
    box(body,frame,0,1.19,0,len+.14,.29,3.02);
    box(body,steel,0,.92,0,len*.75,.54,2.05);
    // Shallow curved roof with separate light-catching eaves.
    const section=new T.Shape();section.moveTo(-1.565,0);section.quadraticCurveTo(-1.44,.36,0,.37);
    section.quadraticCurveTo(1.45,.36,1.565,0);section.closePath();
    const roofLength=engine?len-1.64:len;
    const arch=new T.ExtrudeGeometry(section,{depth:roofLength,steps:engine?28:1,bevelEnabled:false,curveSegments:8});
    if(engine) {
      const points=arch.attributes.position;
      for(let j=0;j<points.count;j++) {
        const u=points.getZ(j);
        const end=1-T.MathUtils.smoothstep(Math.min(u,roofLength-u),0,1.4);
        points.setXYZ(j,points.getX(j)*(.971-.078*end),points.getY(j)*(1-.42*end),u);
      }
      arch.computeVertexNormals();
    }
    arch.rotateY(Math.PI/2);mesh(body,arch,roof,-roofLength/2,4.06,0);
    if(engine) {
      for(const pos of [-6.1,5.8]) {
        const knee=pos<0?5.16:4.58, contact=pos<0?5.92:4.69;
        box(body,steel,pos,4.47,0,1.9,.11,1.2);
        for(const z of [-.47,.47]) {
          rod(body,[pos-.7,4.51,z],[pos+.52,knee,z],.043,pantograph);
          rod(body,[pos+.52,knee,z],[pos-.45,contact,z*.5],.04,pantograph);
        }
        rod(body,[pos-.45,contact,-.85],[pos-.45,contact,.85],.045,steel);
      }
      box(body,steel,.2,4.44,0,3.65,.21,1.6);
      for(const z of [-1.58,1.58]) for(const px of [-7.6,7.5])
        rod(body,[px,1.52,z],[px,2.96,z],.035,brass);
      for(const z of [-.91,.91]) box(body,frame,len/2+.15,1.05,z,.31,.33,.52);
    } else {
      box(body,frame,-len/2-.25,2.37,0,.48,2.4,1.87);
      for(const x of [-5.3,5.3]) box(body,roof,x,4.45,0,3.1,.24,1.85);
    }
    box(body,frame,len/2+.23,.98,0,.6,.3,.32);
    for(const x of [-len*.32,len*.32]) {
      box(body,steel,x,.72,0,3.5,.41,2.37);
      for(const delta of (engine?[-1.55,0,1.55]:[-1.13,1.13])) {
        const wheel=mesh(group,new T.CylinderGeometry(.505,.505,2.06,18),[frame,tyre,tyre],x+delta,.59,0);
        wheel.geometry.rotateX(Math.PI/2);
        wheels.push(wheel);
      }
      for(const z of [-1.12,1.12]) for(const dx of [-.75,.75])
        box(body,frame,x+dx,.94,z,.43,.35,.22);
    }
    bake(body);
    cars.push({group,body,wheels,len});
  }
  return distance=>{
    let nose=distance;
    for(const {group,body,wheels,len} of cars) {
      const rear=nose-len, dx=len, dz=trackZ(nose)-trackZ(rear);
      group.position.set((nose+rear)/2,0,(trackZ(nose)+trackZ(rear))/2);
      group.rotation.y=-Math.atan2(dz,dx);
      body.position.y=.022*Math.sin(distance*1.8+rear*.3);
      body.rotation.z=.0014*Math.sin(.68*distance+rear*.12);
      wheels.forEach(w=>w.rotation.z=-distance/.505);
      nose=rear-.62;
    }
  };
}
