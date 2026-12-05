import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {trackZ, makeTrain} from './passage-train.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import locomotiveUrl from './assets/cinema/wap7-30458.glb?url';

const mix=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp;
const range=252;
const railTop=.16;
const coastal=x=>Math.max(1-T.MathUtils.smoothstep(x,10,54),T.MathUtils.smoothstep(x,213,248));
const parvati=x=>T.MathUtils.smoothstep(x,188,212)*(1-T.MathUtils.smoothstep(x,221,240));
const bridge=x=>Math.max(coastal(x),parvati(x));
function surface(x,z) {
  const lateral=Math.abs(z-trackZ(x));
  const relief=T.MathUtils.smoothstep(lateral,3,19);
  const farBank=T.MathUtils.smoothstep(lateral+4*Math.sin(x*.048+z*.05),27,45);
  const riverBank=T.MathUtils.smoothstep(lateral+3*Math.sin(x*.23+z*.14),13,25);
  const channel=Math.max(coastal(x)*(1-farBank),parvati(x)*(1-riverBank));
  return -.45-3.7*channel+relief*(.56*Math.sin(x*.121+z*.22)+.65*Math.sin(z*.17-x*.067));
}
function seeded(seed) {
  let value=seed;
  return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
}
function ballastTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const random=seeded(17);
  ctx.fillStyle='#928b78';ctx.fillRect(0,0,256,256);
  for(let i=0;i<25000;i++){
    const tone=110+random()*110;
    ctx.fillStyle='rgb('+[tone,tone*.97,tone*.9].join(',')+')';
    ctx.fillRect(random()*256,random()*256,1+random()*4,1+random()*2);
  }
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
function strip(scene, left, right, top, bottom, mat) {
  const vertices=[],uv=[],indices=[];
  for(let x=-240,i=0;x<=range+100;x+=2,i++){
    const z=trackZ(x);
    vertices.push(x,top(x),z+left,x,bottom(x),z+right);
    uv.push(x/4,0,x/4,1);
    if(i)indices.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1);
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
function instances(scene,geo,mat,items) {
  const m=new T.InstancedMesh(geo,mat,items.length);
  const pose=new T.Object3D();
  items.forEach(([x,y,z,sx,sy,sz,angle],i)=>{
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.y=angle||0;
    pose.updateMatrix();m.setMatrixAt(i,pose.matrix);
  });
  m.receiveShadow=true;scene.add(m);return m;
}
function blendIntoVista(material, start, end) {
  // Dissolve the distant terrain and sprites into the photographed shoreline.
  material.transparent=true;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>', `
      #include <fog_fragment>
      gl_FragColor.a *= 1. - smoothstep(${start.toFixed(1)}, ${end.toFixed(1)}, vFogDepth);
      if(gl_FragColor.a<.005)discard;
    `);
  };
  material.customProgramCacheKey=()=>`vista-${start}-${end}`;
  return material;
}
export async function loadWorld(canvas,urlFor) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const loader=new T.TextureLoader();
  async function load(name) {
    const texture=await loader.loadAsync(urlFor(name));
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    return texture;
  }
  const locomotiveLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  try {
    const [{scene:model},coach,ballast,...plants]=await Promise.all([
      locomotiveLoader.loadAsync(locomotiveUrl),
      ...['coach','ballast','tree-0','tree-1','tree-2','tree-3'].map(load),
    ]);
    return createWorld(renderer,{model,coach,ballast},plants);
  } catch(error) {
    renderer.dispose();
    throw error;
  }
}
function createWorld(r,stock,plants) {
  r.setClearColor(0,0);
  r.toneMapping=T.NeutralToneMapping;
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  r.shadowMap.autoUpdate=false;
  const scene=new T.Scene();scene.fog=new T.FogExp2(0xb1c4bc,.0042);
  const coastFog=new T.Color(0xb1c4bc), desertFog=new T.Color(0xd9c6a6), alpineFog=new T.Color(0xb3cada);
  const camera=new T.PerspectiveCamera(33,1,.2,260);
  scene.add(new T.HemisphereLight(0xfffaeb,0x77858b,1.62));
  const sun=new T.DirectionalLight(0xffeeda,2.15);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-38,right:38,bottom:-25,top:25,far:115});
  sun.shadow.bias=-.00035;sun.shadow.normalBias=.014;scene.add(sun,sun.target);
  const train=makeTrain(scene,stock.model,stock.coach,railTop);
  const grain=ballastTexture();
  const mat=(color,settings={})=>new T.MeshStandardMaterial({color,roughness:.92,...settings});
  const ground=new T.PlaneGeometry(630,118,250,60);ground.rotateX(-Math.PI/2);ground.translate(71,0,-24);
  const pos=ground.attributes.position,colors=[];
  const dry=new T.Color('#b39a71'), green=new T.Color('#748668'), alpine=new T.Color('#74867d');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,surface(x,z));
    const arid=Math.exp(-Math.pow((x-102)/55,4));
    const cold=Math.exp(-Math.pow((x-191)/39,4));
    const col=green.clone().lerp(dry,arid).lerp(alpine,cold);
    col.multiplyScalar(.87+.17*Math.sin(x*.4+z*.2)*Math.cos(z*.66));
    colors.push(col.r,col.g,col.b);
    ground.attributes.uv.setXY(i,x/4,z/4);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const terrain=new T.Mesh(ground,blendIntoVista(mat(0xffffff,{map:grain,vertexColors:true}),33,59));
  terrain.renderOrder=2;
  terrain.receiveShadow=true;scene.add(terrain);
  stock.ballast.wrapS=stock.ballast.wrapT=T.RepeatWrapping;
  const gravel=mat(0xd4cec3,{map:stock.ballast,side:T.DoubleSide});
  const rim=x=>-.57+.36*bridge(x);
  strip(scene,-1.8,1.8,()=>-.12,()=>-.12,gravel);
  strip(scene,1.8,2.8,()=>-.12,rim,gravel);
  strip(scene,-2.8,-1.8,rim,()=>-.12,gravel);
  // The water crossings use a narrow steel girder; inland the same
  // ballast profile meets the earth and the girder disappears below grade.
  for(const edge of [-2.38,2.38])strip(scene,edge,edge+.025,()=>-.22,x=>-.24-.83*bridge(x),mat(0x64716a,{side:T.DoubleSide}));
  // One low-resolution reflection pass, only near the water crossings.
  // Projected reflections keep the train, piers and trees in the same water.
  strip(scene,-2.4,2.4,()=>-.22,()=>-.22,mat(0x979282,{side:T.DoubleSide}));
  const water=new Reflector(new T.PlaneGeometry(600,130),{
    textureWidth:640,textureHeight:320,multisample:0,clipBias:.002,color:0x39747a,
    shader:{
      uniforms:{tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},phase:{value:0}},
      vertexShader:`uniform mat4 textureMatrix;
        varying vec4 reflectionUV;varying vec3 worldPoint;
        void main(){
          reflectionUV=textureMatrix*vec4(position,1.);
          worldPoint=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`uniform sampler2D tDiffuse;uniform vec3 color;uniform float phase;
        varying vec4 reflectionUV;varying vec3 worldPoint;
        void main(){
          vec2 p=worldPoint.xz;
          // Two long swells and short diagonal capillary waves carry the
          // reflection off its mirror surface without blurring the bridge.
          vec2 slope=vec2(0.);
          slope+=vec2(.24,.94)*(.032*cos(dot(p,vec2(.72,2.82))-.55*phase));
          slope+=vec2(.65,-.76)*(.020*cos(dot(p,vec2(2.6,-3.04))+.77*phase));
          slope+=vec2(.41,.91)*(.012*cos(dot(p,vec2(4.1,9.1))-1.2*phase));
          vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
          vec2 uv=reflectionUV.xy/reflectionUV.w+slope*vec2(.22,.36);
          vec3 sky=vec3(.24,.38,.41)+.026*sin(p.x*.09+p.y*.16);
          // Fade to sky at the edge of the mirror instead of extending one texel.
          vec2 edge=min(uv,1.-uv);
          float inMirror=smoothstep(0.,.035,min(edge.x,edge.y));
          vec4 mirror=texture2D(tDiffuse,clamp(uv,.002,.998));
          vec3 reflected=mix(sky,mirror.rgb,mirror.a*inMirror);
          vec3 view=normalize(cameraPosition-worldPoint);
          float facing=max(0.,dot(normal,view));
          float fresnel=.15+.74*pow(1.-facing,3.4);
          float bank=smoothstep(22.,38.,abs(p.y-8.*sin(p.x/76.)-2.8*sin(p.x/37.)));
          float river=smoothstep(188.,212.,p.x)*(1.-smoothstep(221.,240.,p.x));
          vec3 lake=mix(color*vec3(1.,.91,.65),vec3(.097,.174,.132),bank*.63);
          vec3 waterColour=mix(lake,vec3(.039,.285,.29),river*.87);
          vec3 sunHalf=normalize(view+normalize(vec3(.41,.84,-.36)));
          float glint=pow(max(0.,dot(normal,sunHalf)),95.)*.13;
          vec3 surface=mix(waterColour,reflected,fresnel)+vec3(1.,.84,.64)*glint;
          float distanceToEye=length(cameraPosition-worldPoint);
          gl_FragColor=vec4(surface,1.-smoothstep(42.,67.,distanceToEye));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  water.material.transparent=true;
  water.renderOrder=1;
  water.rotation.x=-Math.PI/2;water.position.set(50,-2.28,-22);scene.add(water);
  const metal=mat(0xcbc6b2,{metalness:.21});
  for(const z of [-.84,.84]) {
    strip(scene,z-.055,z+.055,()=>railTop,()=>railTop,metal);
    strip(scene,z+.055,z+.056,()=>railTop,()=>.035,mat(0x544940,{side:T.DoubleSide}));
  }
  const sleepers=[],piers=[],rocks=[],foliage=[[],[],[],[]],random=seeded(71);
  for(let x=-201;x<range+91;x+=.71)
    sleepers.push([x,-.024,trackZ(x),.21,.15,2.43,-Math.atan2(trackZ(x+1)-trackZ(x-1),2)]);
  for(let x=-199;x<range+90;x+=8) if(bridge(x)>.65) piers.push([x,-2.55,trackZ(x),.65,3.65,3.3,0]);
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x584d43),sleepers);
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x747b72),piers);
  for(let i=0;i<3700;i++){
    const x=random()*510-160, z=trackZ(x)+(random()-.74)*76;
    const offset=z-trackZ(x);
    if(surface(x,z)<-1.95 || Math.abs(offset)<4.1 || (offset>0 && offset<25 && random()<.73)) continue;
    const kind=coastal(x)>.5?0:x>158&&x<229?2:1;
    const grass=random()<.73 || (offset>0&&offset<25);
    const type=grass?3:kind;
    const h=grass?.45+random()*.88:3.4+random()*6;
    const aspect=plants[type].image.width/plants[type].image.height;
    foliage[type].push([x,surface(x,z)+h/2-.08,z,h*aspect,h,1,.36+random()*.45]);
  }
  foliage.forEach((items,i)=>{
    const plane=new T.PlaneGeometry(1,1);
    const leaves=new T.MeshLambertMaterial({map:plants[i],color:0xb5c6b1,alphaTest:.45,side:T.DoubleSide});
    leaves.depthWrite=false;
    instances(scene,plane,blendIntoVista(leaves,33,61),items).renderOrder=3;
  });
  for(let i=0;i<70;i++){
    const x=204+random()*26, side=i%2===0?1:-1, z=trackZ(x)+side*(8+random()*16);
    const groundY=surface(x,z), size=.36+random()*1.25;
    if(groundY>-3.5 && groundY<-1.2) rocks.push([x,groundY+size*.53,z,size,size*.88,size*.82,random()*Math.PI]);
  }
  const stone=new T.IcosahedronGeometry(1,2);
  const face=stone.attributes.position;
  for(let i=0;i<face.count;i++){
    const x=face.getX(i), y=face.getY(i), z=face.getZ(i);
    const roughness=1+.11*Math.sin(x*7+y*4)*Math.cos(z*6-y*3);
    face.setXYZ(i,x*roughness,y*roughness,z*roughness);
  }
  stone.computeVertexNormals();
  instances(scene,stone,mat(0x898e80,{map:grain}),rocks);
  // Ambient frames reuse the reflection and shadow maps while the camera is still.
  let previousProgress, previousTime, cameraDirty=true, refreshReflection=true;
  const captureReflection=water.onBeforeRender.bind(water);
  water.onBeforeRender=(...args)=>{
    if(refreshReflection)captureReflection(...args);
  };
  return {
    resize(w,h) {
      r.setPixelRatio(Math.min(devicePixelRatio,1.25,1920/w));
      r.setSize(w,h,false);
      const framing=clamp((w/h-1.25)*.13,.035,.18);
      camera.setViewOffset(w,h,-w*framing,0,w,h);
      cameraDirty=true;
    },
    draw(progress,now) {
      refreshReflection=cameraDirty || progress!==previousProgress;
      const x=progress*range;
      water.visible=x<54 || x>190;
      if(refreshReflection){
        cameraDirty=false;
        previousProgress=progress;
        r.shadowMap.needsUpdate=true;
        const sweep=.5-.5*Math.cos(progress*Math.PI*2);
        const look=x-7.1;
        const framing=clamp(1.65/camera.aspect,1,1.5);
        camera.position.set(x+(17-6*sweep)*framing,6.2+sweep*.6,trackZ(x)+(20+4*sweep)*framing);
        camera.lookAt(look,3.05,trackZ(look));
        sun.position.set(x+16,37,trackZ(x)+19);sun.target.position.set(x-4,0,trackZ(x));
        sun.intensity=mix(2.12,1.58,Math.exp(-Math.pow((progress-.78)/.14,2)));
        scene.fog.color.copy(coastFog)
          .lerp(desertFog,Math.exp(-Math.pow((x-109)/60,4)))
          .lerp(alpineFog,Math.exp(-Math.pow((x-194)/38,4)));
      }
      if(water.visible)water.material.uniforms.phase.value=x*.12+now*.00125;
      if(refreshReflection || now!==previousTime){
        train(x,now*.001);
        r.render(scene,camera);
      }
      previousTime=now;
    },
  };
}
