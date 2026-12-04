// Coordinates are in metres. The track and rolling stock share a projection so
// wheels stay on the rail as the camera moves around the leading cab.
export function drawTrain(ctx, width, progress, materials) {
  const turn = .5 + .5 * Math.cos(progress * Math.PI * 4.2);
  const yaw = .21 + turn * .79;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const focal = 625, distance = 22 + 3 * turn, eye = 4.95;
  const centre = width * (.67 + .035 * Math.sin(progress * Math.PI * 2));
  const travelled = progress * 315;
  const project = ([x, y, z]) => {
    const depth = distance - x*s + z*c;
    const k = focal / Math.max(1, depth);
    return [centre + (x*c + z*s)*k, 337 + (eye-y)*k];
  };

  function polygon(colour, points) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    points.map(project).forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fill();
  }
  function line(colour, weight, points) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = weight;
    ctx.beginPath();
    points.map(project).forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.stroke();
  }
  function deck(z, y, depth, colour) {
    polygon(colour,[[-220,y,z],[25,y,z],[25,y-depth,z],[-220,y-depth,z]]);
  }
  // A shallow continuous girder over the water. Moving piers and sleepers provide
  // a near-field reference even when the camera is almost side-on.
  polygon('#827e6a',[[-220,-.17,-1.9],[25,-.17,-1.9],[25,-.17,1.9],[-220,-.17,1.9]]);
  for (let x = -186 - travelled % 9; x < 25; x += 9) {
    polygon('#6a7168',[[x,-1.2,-1.3],[x+1,-1.2,-1.3],[x+.82,-18,-1.3],[x+.22,-18,-1.3]]);
    polygon('#485957',[[x+1,-1.2,-1.3],[x+1,-1.2,1.3],[x+.82,-18,1.3],[x+.82,-18,-1.3]]);
  }
  deck(-1.9,-.17,1.08,'#495957');
  deck(-1.95,-.16,.12,'#a19880');
  deck(-1.95,-1.14,.12,'#333f40');
  // Steel plate joints and rivets pick up light along the near edge.
  for (let x = -115 - travelled % 3.6; x < 24; x += 3.6) {
    line('#5f6a61',1.25,[[x,-.3,-1.93],[x,-1.11,-1.93]]);
    for (const y of [-.37,-1.01]) {
      const [px,py] = project([x+.09,y,-1.96]);
      ctx.fillStyle = '#9c9c87';
      ctx.fillRect(px,py,1.4,1.4);
    }
  }
  for (let x = -170 - travelled % .72; x < 22; x += .72) {
    polygon('#655d50',[[x,-.07,-1.28],[x+.2,-.07,-1.28],[x+.2,-.07,1.28],[x,-.07,1.28]]);
  }
  for (const z of [-.83,.83]) {
    deck(z,0,.09,'#3d4745');
    line('#c6bca1',1.3,[[-200,.01,z],[24,.01,z]]);
  }

  function plate(image, left, right, farZ, nearZ, top, bottom) {
    // Each vertical strip has an affine projection; slicing preserves perspective
    // of the window spacing across even a sharply foreshortened carriage.
    const count = left === right ? 5 : 16;
    for (let i=0; i<count; i++) {
      const t=i/count, u=(i+1)/count;
      const at=(r,y)=>project([left+(right-left)*r,y,farZ+(nearZ-farZ)*r]);
      const a=at(t,top), b=at(u,top), midTop=at((t+u)/2,top), midBot=at((t+u)/2,bottom);
      ctx.save();
      const stripe=image.width/count;
      ctx.transform((b[0]-a[0])/stripe,(b[1]-a[1])/stripe,0,(midBot[1]-midTop[1])/image.height,a[0],a[1]);
      ctx.drawImage(image,image.width*t,0,stripe,image.height,0,0,stripe+.42,image.height);
      ctx.restore();
    }
  }

  function wheel(x,z,r) {
    const rim = [];
    for (let j=0; j<18; j++) {
      const a=j*Math.PI/9;
      rim.push([x+r*Math.cos(a),r+r*Math.sin(a),z]);
    }
    polygon('#202c30',rim);
    const [cx,cy]=project([x,r,z]);
    ctx.fillStyle='#8a8b7b';
    ctx.beginPath();
    ctx.arc(cx,cy,Math.max(1,Math.abs(project([x,r+.17,z])[1]-cy)),0,2*Math.PI);
    ctx.fill();
  }

  const front=3.5;
  for (let i=7; i>=0; i--) {
    const nose = i===0 ? front : front-18.2-(i-1)*23;
    const tail = nose-(i===0 ? 17.7 : 22.45);
    const top=i===0 ? 4.22 : 4.05, z=1.61;
    const flank = (y,v)=>[[tail,y,-v],[nose,y,-v]];
    polygon('#27393b',[[tail,.85,-1.2],[nose,.85,-1.2],[nose,1.36,-1.2],[tail,1.36,-1.2]]);
    for (const bogie of [tail+2.9,nose-2.9]) {
      for(const offset of [-1.14,1.14]) wheel(bogie+offset,-1.05,.48);
      polygon('#39494a',[[bogie-1.55,.44,-1.18],[bogie+1.55,.44,-1.18],[bogie+1.63,.86,-1.18],[bogie-1.64,.86,-1.18]]);
      line('#838679',1,[[bogie-1.18,.59,-1.19],[bogie+1.18,.59,-1.19]]);
    }
    line('#263437',3,[[tail-.55,1.15,0],[tail,1.15,0]]);
    polygon('#65777a',[...flank(top,z),[nose,top+.23,-.88],[tail,top+.23,-.88]]);
    polygon('#8e9891',[[tail,top+.23,-.88],[nose,top+.23,-.88],[nose,top+.23,.88],[tail,top+.23,.88]]);
    polygon('#798681',[[tail,top+.23,.88],[nose,top+.23,.88],[nose,top,z],[tail,top,z]]);
    if (!i) {
      for (const pos of [tail+4,tail+11.3]) {
        line('#384949',2,[[pos,top+.22,0],[pos+1.05,top+.76,0],[pos-.7,top+1.05,0]]);
        line('#62716d',2,[[pos+1.5,top+.22,.1],[pos+.5,top+.71,.1],[pos-.7,top+1.05,.1]]);
        line('#354341',2,[[pos-.7,top+1.05,-.65],[pos-.7,top+1.05,.7]]);
      }
    }
    polygon(i?'#325367':'#365858',[...flank(1.12,z),[nose,top,-z],[tail,top,-z]]);
    plate(i?materials.coach:materials.engine,tail,nose,-z,-z,top,1.12);
    if (!i) {
      plate(materials.cab,nose,nose,-z,z,top,1.02);
      polygon('#384443',[[nose,.55,-1.08],[nose,.55,1.08],[nose,1.02,z],[nose,1.02,-z]]);
      for (const side of [-1,1]) {
        line('#d6c59f',1.5,[[nose+.02,1.55,1.42*side],[nose+.02,3.09,1.42*side]]);
      }
    }
  }
}
