import * as T from 'three';
import { crossings, routeLength } from './passage-route.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {trackZ, makeTrain} from './passage-train.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import locomotiveUrl from './assets/cinema/wap7-30458.glb?url';

const mix=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp;
const range=routeLength;
const railTop=.16;
const smooth=T.MathUtils.smoothstep;
function channelAt(x,[left,deepLeft,deepRight,right]) {
  return smooth(x,left,deepLeft)*(1-smooth(x,deepRight,right));
}
const coastal=x=>Math.max(channelAt(x,crossings[0]),channelAt(x,crossings[2]));
const parvati=x=>channelAt(x,crossings[1]);
const bridge=x=>Math.max(coastal(x),parvati(x));
function surface(x,z) {
  const lateral=Math.abs(z-trackZ(x));
  const relief=T.MathUtils.smoothstep(lateral,3,19);
  const farBank=T.MathUtils.smoothstep(lateral+4*Math.sin(x*.048+z*.05),27,45);
  const riverBank=T.MathUtils.smoothstep(lateral+3*Math.sin(x*.23+z*.14),13,25);
  const offset=z-trackZ(x);
  const bankX=x+.23*offset+3.6*Math.sin(.19*offset+.035*x)*smooth(lateral,0,14);
  const channel=Math.max(coastal(bankX)*(1-farBank),parvati(bankX)*(1-riverBank));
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
function blendIntoVista(material, start, end, railwayBank = false) {
  // Dissolve the distant terrain and sprites into the photographed shoreline.
  material.transparent=true;
  material.onBeforeCompile=shader=>{
    // Keep the far approach beneath the coaches solid while blending the outer
    // scenery into the photograph. Only the terrain mesh has this attribute.
    if (railwayBank) {
      shader.vertexShader = 'attribute float bankWeight; varying float vBankWeight;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBankWeight = bankWeight;');
      shader.fragmentShader = 'varying float vBankWeight;\n' + shader.fragmentShader;
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>', `
      #include <fog_fragment>
      gl_FragColor.a *= 1. - smoothstep(${start.toFixed(1)}, ${end.toFixed(1)}, vFogDepth ${railwayBank ? '- 140. * vBankWeight' : ''});
      if(gl_FragColor.a<.005)discard;
    `);
  };
  material.customProgramCacheKey=()=>`vista-${start}-${end}-${railwayBank}`;
  return material;
}
export async function loadWorld(canvas,urlFor,{compact=false}={}) {
  const lean=compact && (navigator.deviceMemory ?? 8)<=3;
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!lean,powerPreference:'low-power'});
  const loader=new T.TextureLoader();
  async function load(name) {
    const texture=await loader.loadAsync(urlFor(name));
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=compact?Math.min(2,renderer.capabilities.getMaxAnisotropy()):4;
    return texture;
  }
  const locomotiveLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  try {
    const [{scene:model},coach,ballast,...plants]=await Promise.all([
      locomotiveLoader.loadAsync(locomotiveUrl),
      ...['coach','ballast','tree-0','tree-1','tree-2','tree-3'].map(load),
    ]);
    return createWorld(renderer,{model,coach,ballast},plants,compact,lean);
  } catch(error) {
    renderer.dispose();
    throw error;
  }
}
function createWorld(r,stock,plants,compact,lean) {
  r.setClearColor(0,0);
  r.toneMapping=T.NeutralToneMapping;
  r.shadowMap.enabled=!compact;r.shadowMap.type=T.PCFSoftShadowMap;
  r.shadowMap.autoUpdate=false;
  const scene=new T.Scene();scene.fog=new T.FogExp2(0xb1c4bc,.0042);
  const coastFog=new T.Color(0xb1c4bc), desertFog=new T.Color(0xd9c6a6), alpineFog=new T.Color(0xb3cada);
  const camera=new T.PerspectiveCamera(33,1,.2,260);
  scene.add(new T.HemisphereLight(0xfffaeb,0x77858b,1.62));
  const sun=new T.DirectionalLight(0xffeeda,2.15);
  sun.castShadow=!compact;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-38,right:38,bottom:-25,top:25,far:115});
  sun.shadow.bias=-.00035;sun.shadow.normalBias=.014;scene.add(sun,sun.target);
  const train=makeTrain(scene,stock.model,stock.coach,railTop);
  const grain=ballastTexture();
  const mat=(color,settings={})=>new T.MeshStandardMaterial({color,roughness:.92,...settings});
  const ground=new T.PlaneGeometry(range+480,134,Math.ceil((range+480)/2.6),55);
  ground.rotateX(-Math.PI/2);ground.translate(range/2,0,-20);
  const pos=ground.attributes.position,colors=[],bankWeights=[];
  const dry=new T.Color('#b39a71'), green=new T.Color('#748668'), alpine=new T.Color('#74867d'),silt=new T.Color('#827964');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,surface(x,z));
    bankWeights.push(1-smooth(Math.abs(z-trackZ(x)),5,30));
    const arid=Math.exp(-Math.pow((x-480)/105,4));
    const cold=Math.exp(-Math.pow((x-758)/96,4));
    const col=green.clone().lerp(dry,arid).lerp(alpine,cold);
    col.lerp(silt,1-smooth(pos.getY(i),-2.28,-1.4));
    col.multiplyScalar(.87+.17*Math.sin(x*.4+z*.2)*Math.cos(z*.66));
    colors.push(col.r,col.g,col.b);
    ground.attributes.uv.setXY(i,x/4,z/4);
  }
  ground.setAttribute('bankWeight',new T.Float32BufferAttribute(bankWeights,1));
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const terrain=new T.Mesh(ground,blendIntoVista(mat(0xffffff,{map:grain,vertexColors:true}),40,79,true));
  // Composite the submerged ground first. A translucent reflection must
  // reveal the bed beneath it even where the distant water dissolves.
  terrain.renderOrder=1;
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
  // One coplanar mirror, cut to the three actual crossings. Inland views
  // never submit a reflection pass or show an unbounded sheet of water.
  const waterY=-2.28, waterZ=-22;
  const reaches=crossings.map(([left,,,right])=>{
    // Extra width includes the meandering banks. A depth attribute feathers
    // shallow edges instead of allowing rectangular mirror geometry to show.
    const width=right-left+48;
    const reach=new T.PlaneGeometry(width,130,Math.ceil(width/2.5),54);
    reach.translate((left+right)/2,0,0);
    const points=reach.attributes.position, depth=new Float32Array(points.count);
    for(let i=0;i<depth.length;i++) depth[i]=waterY-surface(points.getX(i),waterZ-points.getY(i));
    reach.setAttribute('waterDepth',new T.BufferAttribute(depth,1));
    return reach;
  });
  const water=new Reflector(mergeGeometries(reaches),{
    textureWidth:compact?384:640,textureHeight:compact?192:320,multisample:0,clipBias:.002,color:0x39747a,
    shader:{
      uniforms:{tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null},phase:{value:0}},
      vertexShader:`uniform mat4 textureMatrix;
        attribute float waterDepth;varying float depth;
        varying vec4 reflectionUV;varying vec3 worldPoint;
        void main(){
          depth=waterDepth;reflectionUV=textureMatrix*vec4(position,1.);
          worldPoint=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`uniform sampler2D tDiffuse;uniform vec3 color;uniform float phase;
        varying vec4 reflectionUV;varying vec3 worldPoint;varying float depth;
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
          vec2 sampleUV=clamp(uv,.003,.997);
          vec2 ripple=vec2(.0012,.0018);
          vec4 mirror=.5*texture2D(tDiffuse,sampleUV)
                     +.25*(texture2D(tDiffuse,sampleUV+ripple)+texture2D(tDiffuse,sampleUV-ripple));
          vec3 reflected=mix(sky,mirror.rgb,mirror.a*inMirror);
          vec3 view=normalize(cameraPosition-worldPoint);
          float facing=max(0.,dot(normal,view));
          float fresnel=.15+.74*pow(1.-facing,3.4);
          float bank=smoothstep(22.,38.,abs(p.y-8.*sin(p.x/76.)-2.8*sin(p.x/37.)));
          float river=step(${crossings[1][0]}.0,p.x)*(1.-step(${crossings[1][3]}.0,p.x));
          vec3 lake=mix(color*vec3(1.,.91,.65),vec3(.097,.174,.132),bank*.63);
          vec3 waterColour=mix(lake,vec3(.039,.285,.29),river*.87);
          vec3 sunHalf=normalize(view+normalize(vec3(.41,.84,-.36)));
          float glint=pow(max(0.,dot(normal,sunHalf)),95.)*.13;
          vec3 surface=mix(waterColour,reflected,fresnel)+vec3(1.,.84,.64)*glint;
          float distanceToEye=length(cameraPosition-worldPoint);
          float alpha=smoothstep(-.02,.95,depth)*(1.-smoothstep(42.,72.,distanceToEye));
          if(alpha<.003) discard;
          gl_FragColor=vec4(surface,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  reaches.forEach(geometry=>geometry.dispose());
  water.material.transparent=true;
  water.renderOrder=2;
  water.rotation.x=-Math.PI/2;water.position.set(0,waterY,waterZ);scene.add(water);
  const metal=mat(0xcbc6b2,{metalness:.21});
  for(const z of [-.84,.84]) {
    strip(scene,z-.055,z+.055,()=>railTop,()=>railTop,metal);
    strip(scene,z+.055,z+.056,()=>railTop,()=>.035,mat(0x544940,{side:T.DoubleSide}));
  }
  const sleepers=[],piers=[],caps=[],rocks=[],foliage=[[],[],[],[]],random=seeded(71);
  for(let x=-201;x<range+91;x+=.71)
    sleepers.push([x,-.024,trackZ(x),.21,.15,2.43,-Math.atan2(trackZ(x+1)-trackZ(x-1),2)]);
  for(let x=-199;x<range+90;x+=9) {
    const span=bridge(x);
    if(span<.4) continue;
    const underside=-.24-.83*span, z=trackZ(x);
    const angle=-Math.atan2(trackZ(x+1)-trackZ(x-1),2);
    const foot=Math.min(surface(x,z)-.65,-3.4);
    const capBase=underside-.33;
    caps.push([x,underside-.15,z,1.05,.36,5.05,angle]);
    piers.push([x,(capBase+foot)/2,z,.86,capBase-foot,3.36,angle]);
  }
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x584d43),sleepers);
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x747b72),piers);
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x828982),caps);
  for(let i=0;i<Math.ceil((range+280)*(compact?3.6:6));i++){
    const x=random()*(range+280)-170, z=trackZ(x)+(random()-.74)*76;
    const offset=z-trackZ(x);
    if(surface(x,z)<-1.95 || Math.abs(offset)<4.1 || (offset>0 && offset<25 && random()<.73)) continue;
    const kind=coastal(x)>.5?0:x>665&&x<929?2:1;
    const grass=random()<.73 || (offset>0&&offset<25);
    const type=grass?3:kind;
    const h=grass?.45+random()*.88:3.4+random()*6;
    const aspect=plants[type].image.width/plants[type].image.height;
    foliage[type].push([x,surface(x,z)+h/2-.08,z,h*aspect,h,1,.36+random()*.45]);
  }
  // Clumps of reeds mark the irregular waterline and give the far approach scale.
  for(const [left,,,right] of crossings) {
    for(let i=0;i<(compact?150:320);i++) {
      const x=mix(left-9,right+9,random()), z=trackZ(x)+(random()-.5)*77;
      const y=surface(x,z);
      if(y<-2.6 || y>-.98 || Math.abs(z-trackZ(x))<3.4) continue;
      const h=.4+random()*.75;
      foliage[3].push([x,y+h/2-.04,z,h*1.42,h,1,.4+random()*.46]);
    }
  }
  foliage.forEach((items,i)=>{
    const plane=new T.PlaneGeometry(1,1);
    const leaves=new T.MeshLambertMaterial({map:plants[i],color:0xb5c6b1,alphaTest:.45,side:T.DoubleSide});
    leaves.depthWrite=false;
    const material=blendIntoVista(leaves,33,61);
    // Long stretches of the route are outside the shot. Cull whole groves
    // before submitting their alpha-tested foliage to the GPU.
    const groves=new Map();
    for(const plant of items) {
      const id=Math.floor(plant[0]/96);
      if(!groves.has(id)) groves.set(id,[]);
      groves.get(id).push(plant);
    }
    for(const grove of groves.values()) instances(scene,plane,material,grove).renderOrder=3;
  });
  for(let i=0;i<70;i++){
    const x=784+random()*49, side=i%2===0?1:-1, z=trackZ(x)+side*(8+random()*16);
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
  let renderWidth=0,renderHeight=0,compactMoving=false;
  function fitCompactBuffer() {
    const budget=lean?(compactMoving?340000:570000):(compactMoving?590000:1100000);
    const ratio=Math.min(devicePixelRatio,compactMoving?1.35:2,Math.sqrt(budget/(renderWidth*renderHeight)));
    r.setDrawingBufferSize(renderWidth,renderHeight,ratio);
    r.domElement.dataset.quality=compactMoving?'scroll':'sharp';
    cameraDirty=true;
  }
  return {
    setMoving(moving) {
      if (!compact || moving===compactMoving) return;
      compactMoving=moving;
      if (renderWidth && renderHeight) fitCompactBuffer();
    },
    resize(w,h) {
      renderWidth=w;renderHeight=h;
      if (compact) fitCompactBuffer();
      else {
        r.setPixelRatio(Math.min(devicePixelRatio,1.25,1920/w));
        r.setSize(w,h,false);
      }
      const framing=clamp((w/h-1.25)*.13,.035,.18);
      if (compact) camera.fov=clamp(32 + 16*h/w,45,63);
      camera.setViewOffset(w,h,compact?0:-w*framing,compact?-h*.035:0,w,h);
      cameraDirty=true;
    },
    draw(x,progress,now) {
      refreshReflection=cameraDirty || progress!==previousProgress;
      if(refreshReflection) water.visible=crossings.some(([left,,,right])=>x>=left-40 && x<=right+105);
      if(refreshReflection){
        cameraDirty=false;
        previousProgress=progress;
        r.shadowMap.needsUpdate=true;
        const sweep=.5-.5*Math.cos(progress*Math.PI*2);
        const portrait=compact && camera.aspect < 1;
        const look=x-(portrait ? 2.4 : 7.1);
        const framing=clamp(1.65/camera.aspect,1,1.5);
        camera.position.set(x+(portrait ? 18-4*sweep : (17-6*sweep)*framing),
          6.2+sweep*.6,trackZ(x)+(portrait ? 13+3*sweep : (20+4*sweep)*framing));
        camera.lookAt(look,3.65,trackZ(look));
        sun.position.set(x+16,37,trackZ(x)+19);sun.target.position.set(x-4,0,trackZ(x));
        sun.intensity=mix(2.12,1.58,Math.exp(-Math.pow((progress-.78)/.14,2)));
        scene.fog.color.copy(coastFog)
          .lerp(desertFog,Math.exp(-Math.pow((x-481)/110,4)))
          .lerp(alpineFog,Math.exp(-Math.pow((x-757)/95,4)));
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
