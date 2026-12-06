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
const coastal=x=>Math.max(channelAt(x,crossings[0]),channelAt(x,crossings[1]));

function surface(x,z) {
  const lateral=Math.abs(z-trackZ(x));
  const relief=T.MathUtils.smoothstep(lateral,3,19);
  const farBank=T.MathUtils.smoothstep(lateral+4*Math.sin(x*.048+z*.05),27,45);
  const offset=z-trackZ(x);
  const bankX=x+.23*offset+3.6*Math.sin(.19*offset+.035*x)*smooth(lateral,0,14);
  const channel=coastal(bankX)*(1-farBank);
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
function fadeTerrainEdge(material) {
  material.transparent = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float bankWeight; varying float vBankWeight;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBankWeight = bankWeight;');
    shader.fragmentShader = 'varying float vBankWeight;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
      #include <fog_fragment>
      gl_FragColor.a *= 1. - smoothstep(37., 76., vFogDepth - 12. * vBankWeight);
      if (gl_FragColor.a < .005) discard;
    `);
  };
  material.customProgramCacheKey = () => 'journey-terrain-edge';
  return material;
}
const textures = import.meta.glob('./assets/cinema/{coach,ballast,tree-0,tree-1,tree-3}.webp', {
  eager: true, import: 'default', query: '?url',
});
export async function loadWorld(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const loader=new T.TextureLoader();
  async function load(name) {
    const texture=await loader.loadAsync(textures[`./assets/cinema/${name}.webp`]);
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    return texture;
  }
  const locomotiveLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  try {
    const [{scene:model},coach,ballast,...plants]=await Promise.all([
      locomotiveLoader.loadAsync(locomotiveUrl),
      ...['coach','ballast','tree-0','tree-1','tree-3'].map(load),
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
  const coastFog=new T.Color(0xb1c4bc), desertFog=new T.Color(0xd9c6a6), kochiFog=new T.Color(0xb5c7d1);
  const camera=new T.PerspectiveCamera(33,1,.2,260);
  scene.add(new T.HemisphereLight(0xfffaeb,0x77858b,1.62));
  const sun=new T.DirectionalLight(0xffeeda,2.15);
  const desertSun=new T.Color(0xffddb7);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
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
  const terrain=new T.Mesh(ground,fadeTerrainEdge(mat(0xffffff,{map:grain,vertexColors:true})));
  // Composite the submerged ground first. A translucent reflection must
  // reveal the bed beneath it even where the distant water dissolves.
  terrain.renderOrder=1;
  terrain.receiveShadow=true;scene.add(terrain);
  stock.ballast.wrapS=stock.ballast.wrapT=T.RepeatWrapping;
  const gravel=mat(0xd4cec3,{map:stock.ballast,side:T.DoubleSide});
  const rim=x=>-.57+.36*coastal(x);
  strip(scene,-1.8,1.8,()=>-.12,()=>-.12,gravel);
  strip(scene,1.8,2.8,()=>-.12,rim,gravel);
  strip(scene,-2.8,-1.8,rim,()=>-.12,gravel);
  // The water crossings use a narrow steel girder; inland the same
  // ballast profile meets the earth and the girder disappears below grade.
  for(const edge of [-2.38,2.38])strip(scene,edge,edge+.025,()=>-.22,x=>-.24-.83*coastal(x),mat(0x64716a,{side:T.DoubleSide}));
  // One low-resolution reflection pass, only near the water crossings.
  // Projected reflections keep the train, piers and trees in the same water.
  strip(scene,-2.4,2.4,()=>-.22,()=>-.22,mat(0x979282,{side:T.DoubleSide}));
  // One coplanar mirror, cut to the two backwater crossings. Inland views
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
    textureWidth:640,textureHeight:320,multisample:0,clipBias:.002,color:0x84aab7,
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
          float kochi=smoothstep(870.,940.,p.x);
          vec3 sky=mix(vec3(.24,.38,.41),vec3(.31,.46,.57),kochi)+.014*sin(p.x*.09+p.y*.16);
          // Fade to sky at the edge of the mirror instead of extending one texel.
          vec2 edge=min(uv,1.-uv);
          float inMirror=smoothstep(0.,.035,min(edge.x,edge.y));
          vec2 sampleUV=clamp(uv,.003,.997);
          vec2 ripple=vec2(.0012,.0018);
          vec4 mirror=.5*texture2D(tDiffuse,sampleUV)
                     +.25*(texture2D(tDiffuse,sampleUV+ripple)+texture2D(tDiffuse,sampleUV-ripple));
          vec3 reflected=mix(sky,mirror.rgb,mirror.a*inMirror*mix(1.,.60,kochi));
          vec3 view=normalize(cameraPosition-worldPoint);
          float facing=max(0.,dot(normal,view));
          float fresnel=mix(.15,.11,kochi)+mix(.72,.53,kochi)*pow(1.-facing,3.4);
          vec3 waterColour=mix(vec3(.13,.24,.23),color,kochi);
          vec3 sunHalf=normalize(view+normalize(vec3(.41,.84,-.36)));
          float glint=pow(max(0.,dot(normal,sunHalf)),95.)*.13;
          vec3 surface=mix(waterColour,reflected,fresnel)+vec3(1.,.84,.64)*glint;
          float distanceToEye=length(cameraPosition-worldPoint);
          float shoreline=smoothstep(-.025,.12,depth);
          float horizonFog=1.-smoothstep(43.,83.,distanceToEye);
          float alpha=shoreline*horizonFog;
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
  const sleepers=[],piers=[],caps=[],rocks=[],foliage=[[],[],[]],random=seeded(71);
  for(let x=-201;x<range+91;x+=.71)
    sleepers.push([x,-.024,trackZ(x),.21,.15,2.43,-Math.atan2(trackZ(x+1)-trackZ(x-1),2)]);
  for(let x=-199;x<range+90;x+=9) {
    const span=coastal(x);
    if(span<.4) continue;
    const underside=-.24-.83*span, z=trackZ(x);
    const angle=-Math.atan2(trackZ(x+1)-trackZ(x-1),2);
    const foot=Math.min(surface(x,z)-.65,-3.4);
    const capBase=underside-.33;
    caps.push([x,underside-.15,z,1.05,.36,5.05,angle]);
    piers.push([x,(capBase+foot)/2,z,.86,capBase-foot,3.36,angle]);
  }
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x584d43),sleepers);
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x838a8b),piers);
  instances(scene,new T.BoxGeometry(1,1,1),mat(0x959a97),caps);
  // Keep foliage on the camera side of the solid terrain. Piers and water
  // define the Kochi approach, with no alpha sprites along that shoreline.
  for(let i=0;i<4400;i++){
    const x=random()*875, offset=4.5+random()*13, z=trackZ(x)+offset;
    const y=surface(x,z);
    if(y<-1.95) continue;
    const grass=random()<.88 || offset<12;
    const type=grass?2:x<55?0:1;
    const h=grass?.35+random()*.63:2.8+random()*3.4;
    const aspect=plants[type].image.width/plants[type].image.height;
    foliage[type].push([x,y+h/2-.08,z,h*aspect,h,1,.36+random()*.45]);
  }
  foliage.forEach((items,i)=>{
    const plane=new T.PlaneGeometry(1,1);
    const material=new T.MeshLambertMaterial({
      map:plants[i],color:0xb5c6b1,opacity:1,transparent:false,depthWrite:true,alphaTest:.48,side:T.DoubleSide,
    });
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
    const x=895+random()*42, side=i%2===0?1:-1, z=trackZ(x)+side*(8+random()*16);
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
    draw(x,progress,now) {
      refreshReflection=cameraDirty || progress!==previousProgress;
      if(refreshReflection) water.visible=crossings.some(([left,,,right])=>x>=left-40 && x<=right+105);
      if(refreshReflection){
        cameraDirty=false;
        previousProgress=progress;
        r.shadowMap.needsUpdate=true;
        const sweep=.5-.5*Math.cos(progress*Math.PI*2);
        const look=x-7.1;
        const framing=clamp(1.65/camera.aspect,1,1.5);
        camera.position.set(x+(17-6*sweep)*framing,6.2+sweep*.6,trackZ(x)+(20+4*sweep)*framing);
        camera.lookAt(look,3.65,trackZ(look));
        sun.position.set(x+16,37,trackZ(x)+19);sun.target.position.set(x-4,0,trackZ(x));
        const desert=Math.exp(-Math.pow((x-481)/110,4));
        const kochi=smooth(x,880,1070);
        sun.color.setRGB(1,mix(.91,.97,kochi),mix(.77,.96,kochi)).lerp(desertSun,desert*.38);
        sun.intensity=mix(2.12,1.83,kochi);
        scene.fog.color.copy(coastFog)
          .lerp(desertFog,desert).lerp(kochiFog,kochi);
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
