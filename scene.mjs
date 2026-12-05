import * as T from "./three.module.min.js";
import data from "./data.mjs";
import { contextBuildings, places, plazaWalk, walkway } from "./places.mjs";
import { arrowOutline, routeArrows } from "./route-arrows.mjs";

const palette = {
  stone: 0xeae3d2, white: 0xf3eee0, chalk: 0xf9f4df, sand: 0xc3ac88,
  clay: 0xc28d71, rust: 0xa56c56, glass: 0x56867e, dark: 0x385f5a,
  glassLight: 0x96b4a6, green: 0x688b70, grass: 0xaebf97, path: 0xe4e1c8,
  roof: 0xd6d7bd, water: 0x6eaeb0, asphalt: 0xb8c7bb,
};

const materials = new Map();
function material(color) {
  if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({color}));
  return materials.get(color);
}

const cube = new T.BoxGeometry(1, 1, 1);
function mesh(parent, geometry, color, x, y, z, shadow = true) {
  const item = new T.Mesh(geometry, material(color));
  item.position.set(x, y, z);
  item.castShadow = shadow;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}

function box(parent, color, x, y, z, width, height, depth, shadow) {
  const item = mesh(parent, cube, color, x, y, z, shadow);
  item.scale.set(width, height, depth);
  return item;
}

function mass(parent, x, z, w, d, h, options = {}) {
  const { ground = .65, floors = 0, color = palette.stone, glazing = palette.glass,
    roof = palette.white, banded = false, ribs = true } = options;
  box(parent, color, x, ground + h / 2, z, w, h, d);
  box(parent, roof, x, ground + h + .2, z, w + .45, .4, d + .45);
  if (!floors) return;
  const floor = h / (floors + .65);
  const vertical = floor * (banded ? .59 : .63);
  for (let index = 0; index < floors; index++) {
    const y = ground + floor * (index + .77);
    for (const sign of [-1, 1]) {
      box(parent, glazing, x, y, z + sign * (d / 2 + .02), w - 1.25, vertical, .13, false);
      box(parent, glazing, x + sign * (w / 2 + .02), y, z, .13, vertical, d - 1.25, false);
    }
  }
  if (!ribs) return;
  for (const sign of [-1, 1]) {
    for (let off = 2.8; off < w - 1.1; off += 3.1) {
      box(parent, color, x - w / 2 + off, ground + h / 2, z + sign * (d / 2 + .11), .32, h, .22, false);
    }
    for (let off = 2.8; off < d - 1.1; off += 3.1) {
      box(parent, color, x + sign * (w / 2 + .11), ground + h / 2, z - d / 2 + off, .22, h, .32, false);
    }
  }
}

function slab(parent, x, z, width, depth, top, depthY, color, radius = 2) {
  const hw = width / 2;
  const hd = depth / 2;
  const outline = new T.Shape();
  outline.moveTo(-hw + radius, -hd);
  outline.lineTo(hw - radius, -hd);
  outline.quadraticCurveTo(hw, -hd, hw, -hd + radius);
  outline.lineTo(hw, hd - radius);
  outline.quadraticCurveTo(hw, hd, hw - radius, hd);
  outline.lineTo(-hw + radius, hd);
  outline.quadraticCurveTo(-hw, hd, -hw, hd - radius);
  outline.lineTo(-hw, -hd + radius);
  outline.quadraticCurveTo(-hw, -hd, -hw + radius, -hd);
  const item = mesh(parent, new T.ExtrudeGeometry(outline, {
    depth: depthY, bevelEnabled: false, curveSegments: 8,
  }), color, x, top - depthY, z);
  item.rotation.x = -Math.PI / 2;
  return item;
}

function stripe(parent, points, width, y, color, dashed = false) {
  for (let index = 1; index < points.length; index++) {
    const [x, z] = points[index - 1];
    const [tx, tz] = points[index];
    const length = Math.hypot(tx - x, tz - z);
    if (!length) continue;
    const angle = -Math.atan2(tz - z, tx - x);
    const step = dashed ? 5 : length;
    for (let offset = 0; offset < length; offset += step) {
      const size = Math.min(dashed ? 2.1 : length + .12, length - offset + .12);
      const at = (offset + size / 2) / length;
      const item = box(parent, color, x + (tx - x) * at, y, z + (tz - z) * at, size, .035, width, false);
      item.rotation.y = angle;
    }
  }
}

const treeTop = new T.IcosahedronGeometry(1, 1);
const treeTrunk = new T.CylinderGeometry(.18, .27, 1, 6);
function tree(parent, x, z, size, variant) {
  const colors = [0x52745b, 0x789465, 0x405f50, 0x96a877, 0x687f54];
  const y = size * .92;
  const trunk = mesh(parent, treeTrunk, 0x887b62, x, .25 + y / 2, z);
  trunk.scale.y = y;
  const top = mesh(parent, treeTop, colors[variant % colors.length], x, y + size * .67, z);
  top.rotation.y = variant * .7;
  top.scale.set(size, size * 1.14, size * .95);
  if (variant % 3 === 0) {
    mesh(parent, treeTop, colors[(variant + 1) % colors.length], x + size * .61, y + size * .48, z + .24)
      .scale.setScalar(size * .61);
  }
}

function campusHill(scene, random) {
  // Ridge behind the pool and LI, tapering to the adjoining campus ground.
  const left=-86, right=30, north=-67, south=-43;
  const height=(x,z)=>{
    const u=(x-left)/(right-left);
    const v=(z-north)/(south-north);
    const crest = T.MathUtils.lerp(6.8,20.4,u);
    const ends = T.MathUtils.smoothstep(u,0,.13)*(1-T.MathUtils.smoothstep(u,.88,1));
    return .135+crest*ends*Math.sin(Math.PI*v)**1.22*(1.13-.30*v);
  };
  const ground = new T.PlaneGeometry(right-left,south-north,48,20);
  ground.rotateX(-Math.PI/2);
  ground.translate((left+right)/2,0,(north+south)/2);
  const positions=ground.attributes.position;
  const colors=[];
  const foot=new T.Color(0xc1ceaa);
  const ridge=new T.Color(0x86a276);
  for(let i=0;i<positions.count;i++){
    const x=T.MathUtils.clamp(positions.getX(i),left,right);
    const z=T.MathUtils.clamp(positions.getZ(i),north,south);
    const y=height(x,z);
    positions.setY(i,y);
    const tone=foot.clone().lerp(ridge,T.MathUtils.clamp(y/18,0,1));
    colors.push(tone.r,tone.g,tone.b);
  }
  ground.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const slope=new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true}));
  slope.castShadow=slope.receiveShadow=true;
  scene.add(slope);
  for(let i=0;i<37;i++){
    const x=left+5+random()*(right-left-10);
    const z=north+2+random()*(south-north-5);
    const base=new T.Group();
    base.position.set(x,height(x,z),z);
    scene.add(base);
    tree(base,0,0,1.12+random()*1.12,i);
  }
}

function landscape(scene) {
  const shadow = new T.Mesh(new T.PlaneGeometry(690, 690), new T.ShadowMaterial({opacity: .15, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -9.2;
  shadow.receiveShadow = true;
  scene.add(shadow);
  slab(scene, 0, 0, 252, 139, -3.9, 4.5, 0x678679, 6);
  slab(scene, 0, 0, 251, 138, -3.2, .7, 0x90a998, 6);
  slab(scene, 0, 0, 250, 137, -.3, 2.9, 0xb5c8af, 6);
  slab(scene, 0, 0, 246.5, 133.5, .04, .35, 0xd4ddc2, 5);

  const lawns = [
    [-111,-17,14,60], [-70,-48,41,24], [-30,-53,32,19], [9,-51,40,25],
    [52,-41,39,45], [72,-52,34,19], [112,-11,14,38], [93,29,25,29],
    [99,53,25,17], [3,53,46,16], [-60,53,20,18], [-112,40,12,27],
    [-45,-10,14,27], [38,-8,15,35], [72,15,19,18], [34,54,16,15],
  ];
  for (const [index, [x,z,w,d]] of lawns.entries()) {
    slab(scene,x,z,w,d,.14,.12,index % 3 === 0 ? 0xbdc9a3 : 0xc8d4b2,2.5);
  }

  for (const [id, neighbors] of Object.entries(data.network)) {
    for (const to of Object.keys(neighbors).map(Number)) {
      if (Number(id) < to) stripe(scene, walkway(Number(id), to), 3.7, .21, palette.path);
    }
  }

  const roads = [
    [[-122,19],[-76,19],[-48,20],[-44,27],[-45,49],[-42,65]],
    [[-40,20],[-31,19],[-25,23],[-18,35],[6,40],[33,43],[51,51],[81,53]],
    [[34,43],[43,29],[49,12],[65,-9],[84,-30],[97,-42],[120,-55]],
    [[108,-51],[117,-38],[117,-18],[104,9],[89,30],[80,52],[77,66]],
    [[-114,-64],[-110,-39],[-107,-29],[-99,-25]],
  ];
  for (const road of roads) {
    stripe(scene,road,5.7,.25,0xdde0cc);
    stripe(scene,road,4.5,.29,palette.asphalt);
    stripe(scene,road,.23,.33,0xf6f1d8,true);
  }
  stripe(scene,plazaWalk,4.9,.365,0xeee7d1);
  for (const [x,z] of [[-93,19],[-52,20],[-31,19],[38,37]]) {
    for (let line=0;line<6;line++) {
      box(scene,0xeee9d5,x-1.38+line*.52,.35,z,.24,.055,3.35,false);
    }
  }

  let seed = 184;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  campusHill(scene,random);
  const groves = [[-115,-31,5,21,14],[51,-47,14,10,17],[70,-42,8,8,8],[49,-20,7,10,8],
    [111,-8,6,6,6],[94,23,8,11,10],[104,47,11,9,11],[-8,51,15,6,11],
    [-59,49,5,9,6],[-114,40,5,11,7],[35,56,8,5,5],[65,11,6,4,5],
    [-115,12,2.8,5,5],[-74,14.6,1,1.8,2]];
  for (const [gx,gz,w,d,number] of groves) {
    for (let i=0;i<number;i++) tree(scene,gx+(random()-.5)*w*2,gz+(random()-.5)*d*2,1.04+random()*1.5,i);
  }
}

const silver = 0xd9dfd8;
const concrete = 0xe8e7dc;
const deepGlass = 0x304e55;
const jadeGlass = 0x547d7b;

function profile(parent, points, bottom, height, color) {
  const outline = new T.Shape(points.map(([x,z]) => new T.Vector2(x,-z)));
  const geometry = new T.ExtrudeGeometry(outline,{depth:height,bevelEnabled:false});
  const item = mesh(parent,geometry,color,0,bottom,0);
  item.rotation.x = -Math.PI/2;
  return item;
}

function trimRoof(g, x, z, w, d, height, color = silver) {
  for (const side of [-1,1]) {
    box(g,color,x,height,z+side*d/2,w,.44,.31,false);
    box(g,color,x+side*w/2,height,z,.31,.44,d,false);
  }
}

function rooftopPlant(g, x, z, w, d, level) {
  box(g,0xb2bebb,x,level+.6,z,w,1.2,d);
  box(g,silver,x,level+1.26,z,w+.27,.16,d+.27);
  for (let i=1;i<=4;i++) {
    const dx=x+w*(i/5-.5);
    box(g,0x738889,dx,level+1.38,z,.29,.12,d*.66,false);
  }
}

function beam(g, color, from, to, width, depth = width) {
  const a=new T.Vector3(...from);
  const b=new T.Vector3(...to);
  const delta=b.clone().sub(a);
  const mid=a.addScaledVector(delta,.5);
  const member=box(g,color,mid.x,mid.y,mid.z,width,delta.length(),depth,false);
  member.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
}

function entrance(g, x, z, w, { floor = .65, canopy = 3.7, depth = 2.4, angle = 0 } = {}) {
  const entry=new T.Group();
  entry.position.set(x,0,z);
  entry.rotation.y=angle;
  g.add(entry);
  box(entry,deepGlass,0,floor+1.4,.06,w-.7,2.8,.15,false);
  for (let index=1;index<5;index++) {
    box(entry,silver,w*(index/5-.5),floor+1.38,.17,.1,2.77,.12,false);
  }
  box(entry,concrete,0,floor+canopy,depth/2,w+.65,.32,depth);
  box(entry,0x89aaa8,0,floor+canopy+.22,depth/2,w-.1,.12,depth*.83,false);
  for (const sign of [-1,1]) {
    box(entry,silver,sign*(w/2-.15),floor+canopy/2,depth-.18,.23,canopy,.23,false);
  }
  for (let step=0;step<3;step++) {
    const top=floor*.34*(step+1);
    box(entry,0xd4d7cb,0,top/2,depth+.23-step*.53,w+1,top,.68,false);
  }
}

function glazingGrid(g, x, z, w, d, bottom, height, floors, bays, color = deepGlass) {
  box(g,color,x,bottom+height/2,z,w,height,d);
  for (let floor=1;floor<floors;floor++) {
    const y=bottom+floor*height/floors;
    for (const side of [-1,1]) {
      box(g,0xb9c7c4,x,y,z+side*(d/2+.03),w,.14,.13,false);
      box(g,0xb9c7c4,x+side*(w/2+.03),y,z,.13,.14,d,false);
    }
  }
  for (let bay=1;bay<bays;bay++) {
    for (const side of [-1,1]) {
      box(g,0xb9c7c4,x+w*(bay/bays-.5),bottom+height/2,z+side*(d/2+.05),.10,height,.12,false);
      box(g,0xaabbb8,x+side*(w/2+.05),bottom+height/2,z+d*(bay/bays-.5),.12,height,.10,false);
    }
  }
  trimRoof(g,x,z,w,d,bottom+height+.09);
}

function cylindricalCore(g, x, z, level, height, radius, color) {
  mesh(g,new T.CylinderGeometry(radius,radius,height,22),color,x,level+height/2,z);
  for (let y=level+2.8;y<level+height;y+=3.15) {
    mesh(g,new T.CylinderGeometry(radius+.15,radius+.15,.22,22),silver,x,y,z,false);
  }
}

function facetedWing(g, base, upper, accents, windowRows) {
  const sideMaterial = new T.MeshLambertMaterial({side:T.DoubleSide});
  function surface(vertices,color,shadow=true) {
    const geometry=new T.BufferGeometry();
    const triangles=[];
    for(let i=1;i<vertices.length-1;i++) triangles.push(vertices[0],vertices[i],vertices[i+1]);
    geometry.setAttribute("position",new T.Float32BufferAttribute(triangles.flatMap(v=>v.toArray()),3));
    geometry.computeVertexNormals();
    const face=new T.Mesh(geometry,sideMaterial);
    face.material=sideMaterial.clone();
    face.material.color.setHex(color);
    face.castShadow=shadow;
    face.receiveShadow=true;
    g.add(face);
  }
  const lower=base.map(point=>new T.Vector3(...point));
  const higher=upper.map(point=>new T.Vector3(...point));
  for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length;
    const [a,b,c,d]=[lower[i],lower[j],higher[j],higher[i]];
    surface([a,b,c,d],accents[i] ?? concrete);
    const shift=b.clone().sub(a).cross(d.clone().sub(a)).normalize().multiplyScalar(.07);
    const sample=(x,y)=>a.clone().lerp(b,x).lerp(d.clone().lerp(c,x),y).add(shift);
    for(const [level,left,right] of windowRows[i] ?? []){
      surface([sample(left,level),sample(right,level),sample(right-.035,level+.044),
        sample(left+.025,level+.044)],deepGlass,false);
    }
  }
  surface(higher,0xe9e9de);
}

function addForecourtBuildings(scene) {
  for (const [index,{name,x,z,size,height}] of contextBuildings.entries()) {
    const building = new T.Group();
    building.name=name;
    building.position.set(x,0,z);
    building.rotation.y=Math.PI/4;
    scene.add(building);
    const wall=[0xd4d9cf,0xdad9cc,0xcdd7cc,0xd9dfd3][index];
    slab(building,0,0,size+.66,size+.66,.40,.29,0xd5d9c9,.5);
    mass(building,0,0,size,size,height,{
      ground:.4,floors:3,color:wall,glazing:0x72918a,roof:0xe1e5d8,banded:true,ribs:false,
    });
    const roof=height+.81;
    trimRoof(building,0,0,size+.06,size+.06,roof+.20,wall);
    rooftopPlant(building,-.6,-.5,2.25,2.7,roof);
    for(const offset of [-1.9,0,1.9]){
      box(building,wall,offset,height*.51,size/2+.08,.18,height*.84,.16,false);
    }
  }
}

function connectBocAndLau(scene) {
  const x=-9.75, z=-5, width=5.5;
  const high=3.13, low=.15;
  const length=13.15;
  // A level corridor continues between the façades, with stairs opening to the west.
  box(scene,concrete,x,high-.21,z,width,.42,length);
  box(scene,0xa7bab3,x+width/2-.15,high+1.13,z,.22,2.25,length-.09);
  box(scene,silver,x,high+2.47,z,width+.28,.26,length+.23);
  for (let bay=0;bay<6;bay++){
    const at=z-length/2+.45+bay*2.45;
    box(scene,0xbac7bd,x+width/2-.17,high+1.18,at,.17,2.32,.21,false);
    if(Math.abs(at+5.4)>1.9) box(scene,0xbac7bd,x-width/2+.17,high+1.18,at,.17,2.32,.21,false);
  }
  for(const offset of [-4.5,4.3]) box(scene,0xa9b6aa,x,1.40,z+offset,.46,2.80,2.9);
  const upper=x-width/2-.62, lower=-23.5, count=11;
  const run=(upper-lower)/count;
  const stairZ=-5.4, stairWidth=3.65;
  box(scene,concrete,upper+.33,high/2,stairZ,.72,high,stairWidth);
  for(let i=0;i<count;i++){
    const level=T.MathUtils.lerp(high,low,(i+1)/count);
    const at=upper-(i+.5)*run;
    box(scene,0xbec8bd,at,level/2,stairZ,run+.015,level,stairWidth);
    box(scene,0xf0e8d6,at-run/2+.12,level+.02,stairZ,.23,.04,stairWidth,false);
  }
  for(const side of [-1,1]){
    const edge=stairZ+side*(stairWidth/2-.12);
    beam(scene,0x687e73,[upper,high+.64,edge],[lower,low+.64,edge],.15);
    for(let i=0;i<=5;i++){
      const fraction=i/5;
      const level=T.MathUtils.lerp(high,low,fraction);
      box(scene,0x687e73,T.MathUtils.lerp(upper,lower,fraction),level+.25,edge,.13,.65,.13,false);
    }
  }
}

function connectLiAndLau(scene) {
  const x=14, z=-2.64, width=4.5, length=10.15;
  // The short corridor attaches above the open passage at ground level.
  box(scene,concrete,x,6.13,z,width,.38,length);
  box(scene,0x779091,x,7.42,z,width-.34,2.26,length-.04);
  box(scene,silver,x,8.68,z,width+.16,.29,length+.10);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      box(scene,0xc7d1c9,x+side*(width/2-.12),7.40,z-4.18+i*1.67,.14,2.27,.14,false);
    }
  }
}

function connectLauAndInternational(scene) {
  const start=new T.Vector3(24,6.5,11.5);
  const end=new T.Vector3(50,6.5,30.5);
  const center=start.clone().lerp(end,.5);
  const delta=end.clone().sub(start);
  const length=delta.length();
  const bridge=new T.Group();
  bridge.position.copy(center);
  bridge.rotation.y=-Math.atan2(delta.z,delta.x);
  scene.add(bridge);
  box(bridge,0xb3c0bb,0,0,0,length,.40,3.8);
  box(bridge,0x597a7d,0,1.46,0,length,2.60,3.12);
  box(bridge,silver,0,2.92,0,length,.34,3.84);
  for(const z of [-1.8,1.8]){
    for(let i=0;i<8;i++){
      const x=-length/2+i*length/8;
      beam(bridge,concrete,[x,.23,z],[x+length/8,2.76,z],.16);
    }
  }
  for(const x of [-length*.30,length*.29]){
    box(bridge,0x9eadab,x,-3.1,0,.74,6.2,2.6);
  }
}

const builders = {
  1(g) {
    slab(g,0,0,46,24,.65,.52,0xd8d9ca,2.3);
    slab(g,-5,.2,34,19,9.8,9.15,0xa68c83,2.6);
    slab(g,-5,.2,34.3,19.3,6.6,.62,0xc3b9ac,2.6);
    slab(g,-5,.2,34.7,19.8,9.77,1.32,0xd3d5ce,2.6);
    slab(g,-5,.2,31.5,17,10.05,.27,0xa8b5b0,2.1);
    glazingGrid(g,12,0,17.7,17.5,.7,13.3,5,8,0x40585c);
    box(g,0xc0c9c3,12,13.55,0,14.4,.61,14.1);
    trimRoof(g,12,0,17.7,17.5,14.24);
    for(const [x,z,w] of [[-15,-9.6,6.6],[-1,-9.6,7.8],[-15,9.6,6.0],[-1,9.6,7.4]]){
      glazingGrid(g,x,z,w,.36,2,8.85,5,5,jadeGlass);
    }
    slab(g,-8,.2,16.2,4.1,10.54,.44,0x7ea5a3,.7);
    for(let x=-14;x<=-2;x+=2) box(g,silver,x,10.65,.2,.11,.18,3.75,false);
    rooftopPlant(g,-18,1.6,3.5,4,10.08);
    const entryX=places[1].gate[0]-places[1].x;
    entrance(g,entryX,-9.48,5.4,{canopy:3.25,depth:3.75,angle:Math.PI});
    box(g,0xdedccf,entryX,.28,-13.95,6.9,.50,3.5);
  },
  2(g) {
    profile(g,[[-33,-24],[-16,-24],[-16,-8],[29,-8],[33,-3],[33,19],[25,19],
      [25,23],[-32,23],[-32,10],[-35,10],[-35,-7],[-33,-7]],.16,.39,0xdde0cd);
    mass(g,-1,-2,56,14,15.1,{floors:5,color:silver,glazing:jadeGlass,roof:0xd1d8d2,banded:true,ribs:false});
    mass(g,-25,-11,13,25,17.2,{floors:5,color:silver,glazing:deepGlass,roof:0xd0d7d2,banded:true});
    for(const [x,depth,h] of [[-23,21,17.8],[-9,17.5,14.2],[8.7,18,15.5],[22.3,19.5,16.2]]){
      mass(g,x,8.1,8.9,depth,h,{floors:5,color:concrete,glazing:jadeGlass,roof:0xd4dbd4,banded:true,ribs:false});
      trimRoof(g,x,8.1,8.8,depth-.07,h+.94);
    }
    for(const x of [-13.7,13.2]) cylindricalCore(g,x,5.7,.65,16.5,1.34,0x95a5a5);
    const entryX=places[2].gate[0]-places[2].x;
    box(g,0xa5b9b0,entryX,.37,15.05,4.7,.52,18.8);
    entrance(g,entryX,5.07,4.15,{canopy:3.5,depth:3.6});
    box(g,0x9fbab1,entryX,4.09,16.55,4.6,.23,15.7);
    box(g,silver,entryX,4.27,24.34,4.84,.49,.37);
    for (const side of [-1,1]) {
      for (let z=10.1;z<24;z+=3.38) {
        box(g,silver,entryX+side*2.13,2.29,z,.23,3.54,.23,false);
      }
    }
    rooftopPlant(g,-25,-16,6.4,5.6,18.24);
    rooftopPlant(g,4,-5,8.5,5.5,16.17);
  },
  3(g) {
    slab(g,0,-1.6,40,41.2,.51,.42,0xd7ddcf,1.7);
    profile(g,[[-19,-15],[-11,-15],[-11,3],[15,3],[18,6],[18,14],[-19,14]],.54,2.5,0x9dadab);
    for(let deck=0;deck<4;deck++){
      const y=3.02+deck*2.60;
      const setback=deck*.26;
      const footprint=[[-18.8+setback,-15],[-11.8-setback,-15],[-11.8-setback,3.1],
        [14.6,3.1],[18,6.1],[18,13.5-setback],[-18.8+setback,13.5-setback]];
      profile(g,footprint,y,1.76,deepGlass);
      profile(g,footprint.map(([x,z])=>[x<0?x-.20:x+.22,z<3.4?z-.35:z+.3]),y+1.76,.81,concrete);
      if(deck<3) box(g,0x87a49e,-11.8-setback,y+.1,-6,.19,.18,17.7,false);
    }
    slab(g,3,-9,26,17,.59,.22,0xe0dfd3,1);
    slab(g,3,-9,22.1,13.9,.66,.09,0x51aabb,.65);
    for(let lane=0;lane<8;lane++){
      box(g,0x318696,3,.723,-14.8+lane*1.65,20.4,.052,.13,false);
    }
    for(const x of [-7.8,13.8]){
      for(let z=-14.75;z<-2.5;z+=1.7) box(g,0xf0f1e6,x,.82,z,.57,.27,.59,false);
    }
    box(g,0x8a9c87,-15.3,13.55,-4.7,2.8,.25,16.3,false);
    box(g,0x8b9f87,4.6,13.55,11.9,22.5,.25,2.7,false);
    rooftopPlant(g,-8,9.25,5,4.5,13.3);
    entrance(g,-1,14.05,7.9,{canopy:2.82,depth:2});
  },
  4(g) {
    profile(g,[[-17,-7],[-8,-15],[4,-17],[12,-12],[15,-17],[22,-17],[22,-5],
      [13,4],[12,15],[6,22],[-2,22],[-8,16],[-8,5]],.12,.55,0xd7dece);
    for(const [x,z,w,d,h,angle] of [[-9,-8,9.8,17.7,21,.65],[12,-9,9.5,17.8,24,-.7],[3,-2,11.7,17.3,24,.25]]){
      const wing=new T.Group();
      wing.position.set(x,0,z);
      wing.rotation.y=angle;
      g.add(wing);
      mass(wing,0,0,w,d,h,{floors:7,color:silver,glazing:jadeGlass,roof:0xc2ccc7,banded:true,ribs:false});
      rooftopPlant(wing,0,-2,w*.51,d*.43,h+1.05);
    }
    const px=3,pz=10;
    slab(g,px,pz,14.1,17.7,4.2,3.52,0x526d6b,6.3);
    for(let level=0;level<7;level++){
      const y=4.2+level*2.75;
      slab(g,px,pz,13.7,17,y+2.44,2.44,level%2?0x6f9395:0x557b81,6.25);
      slab(g,px,pz,14.3,17.7,y+2.77,.33,0xc4cecc,6.45);
    }
    for(const z of [5,7.3,9.5,11.7,14.2]){
      box(g,0xbecac7,9.84,13.55,z,.13,18.5,.11,false);
    }
    for(let i=0;i<8;i++){
      const angle=Math.PI*i/7;
      box(g,0xbecac7,px+6.63*Math.cos(angle),13.55,pz+2.1+6.21*Math.sin(angle),.15,18.6,.15,false);
    }
    slab(g,px,pz,14.6,18.1,23.9,.53,0xcbd4d0,6.75);
    rooftopPlant(g,px,pz-2,5.8,6.5,23.9);
    entrance(g,px,18.65,7,{canopy:3.05});
  },
  5(g) {
    profile(g,[[-22.5,-3],[-16,-10],[19,-10],[27,-4],[27,5],[20,10],[4,11],
      [-20,11],[-22.5,7]],.16,.49,0xd9dccd);
    profile(g,[[-22.3,-3],[-15,-8.4],[19,-8.4],[25,-3],[25,5.1],[18,8.8],
      [-18,8.8],[-22.3,5.5]],.68,4.1,0x9eaead);
    glazingGrid(g,-8,.4,24,14.9,.78,4.1,2,12,0x547578);
    profile(g,[[-22.7,-4],[-15,-8.7],[19,-8.7],[25.6,-3],[25.6,5.4],[18,9],
      [-18,9],[-22.7,5.6]],4.85,1.00,silver);
    glazingGrid(g,15,-.4,17.8,11.6,5.89,2.6,1,9,0x6a8889);
    profile(g,[[5,-6.5],[21,-6.5],[25,-3],[25,3],[21,5.5],[5,5.5]],8.51,.59,concrete);
    mass(g,-6,-.2,14.8,12.9,29.6,{ground:6.22,floors:14,color:0xb4c5c6,glazing:0x43686f,roof:concrete,banded:true,ribs:false});
    mass(g,-13.5,-2.1,5.4,8.7,31,{ground:5.54,floors:0,color:silver,roof:0xd6ded9});
    box(g,silver,-1.2,21.6,6.55,.35,27,.34,false);
    for(const x of [-14.8,-13.4,-12,-10.6]){
      for(const y of [12,20.5,29.6]) box(g,0x60797d,x,y,2.36,.30,6.5,.11,false);
    }
    for(let level=1;level<=14;level++){
      box(g,0xc7d2d0,-6,6.19+level*2.04,6.36,14.9,.22,.57,false);
    }
    box(g,0xe5e8de,-9,8.4,8.42,20.2,3.5,1.05);
    trimRoof(g,-6,-.2,14.8,12.9,36.67);
    rooftopPlant(g,-7,-1.3,6.3,6.7,36.25);
    entrance(g,-7,8.99,8.1,{canopy:3.65,depth:2.9});
  },
  6(g) {
    slab(g,0,1,23,19,.58,.41,0xe9dfc3,2.5);
    slab(g,0,1,19,14,.67,.16,0xdacdb0,1.5);
    for(let i=0;i<8;i++) {
      box(g,0xc6b99e,-8+i*2.2,.77,1,.12,.06,12,false);
      box(g,0xc6b99e,0,.77,-5+i*1.6,18,.06,.12,false);
    }
    slab(g,-4,0,7.4,7.4,1.07,.43,0xf2ead4,3.6);
    slab(g,-4,0,5.9,5.9,1.16,.12,0x86aba0,2.8);
    slab(g,-4,0,1.3,1.3,1.56,.43,0xece1c3,.61);
    for(let i=0;i<3;i++) {
      box(g,palette.sand,5+i*1.5,1.1,-3,1,.55,4);
      tree(g,-6+i*5,8,1.25,i);
    }
  },
  7(g) {
    profile(g,[[-15,-6],[-9,-12],[10,-12],[15,-8],[15,9],[9,12],[-11,12],[-15,7]],.12,.51,0xd9dfd1);
    glazingGrid(g,-3.8,-.6,16.9,14.5,.65,13.5,5,10,0x385e6b);
    glazingGrid(g,4.7,-4.9,14.4,12.6,13.9,8.1,3,7,0x3d6270);
    glazingGrid(g,-4,6.2,19,7.4,.65,11.5,4,10,0x355864);
    box(g,0xdfe2d8,11.25,11.2,-2.5,3.30,21.1,17.15);
    box(g,0xced7d0,-11.4,8.1,-3.65,2.45,15.04,15.10);
    box(g,0xd7ddd6,-5.4,8.9,10.08,1.85,15.90,1.24);
    box(g,0xd6ded7,9.25,16.68,2.5,1.94,11.52,1.1);
    rooftopPlant(g,5.9,-5.7,7.8,5.5,22.35);
    trimRoof(g,-4,6.2,19,7.4,12.45);
    entrance(g,-7.75,-8,6.75,{canopy:3.10,angle:Math.PI});
  },
  8(g) {
    const building=new T.Group();
    building.rotation.y=.63;
    g.add(building);
    profile(building,[[-22,-9],[-14,-13],[8,-13],[19,-9],[22,-1],[14,10],[-6,12],[-20,7]],.14,.49,0xdce1d2);
    facetedWing(building,
      [[-13,.65,4],[8,.65,4],[15,.65,-3],[7,.65,-9],[-13,.65,-9]],
      [[-14,35,4],[13,23,4],[17,26,-3],[6,30,-9],[-13,25,-9]],
      [0xeae9dd,0xc3cecc,0xdbe1dc,0xd9e0da,0xd4dad5],
      [
        [[.15,.08,.52],[.29,.14,.70],[.40,.05,.55],[.52,.27,.77],[.63,.14,.60],[.76,.13,.77],[.87,.10,.48]],
        [[.14,.10,.83],[.29,.21,.82],[.46,.15,.86],[.59,.08,.70],[.72,.23,.85]],
        [[.24,.11,.80],[.42,.26,.86],[.61,.13,.61]],
        [[.18,.12,.47],[.34,.17,.80],[.55,.13,.62],[.72,.25,.79]],
        [[.18,.15,.77],[.35,.19,.88],[.48,.13,.78],[.63,.25,.80],[.80,.15,.68]],
      ]);
    facetedWing(building,
      [[-20,.65,5],[-4,.65,7],[9,.65,5],[8,.65,-4],[-20,.65,-4]],
      [[-23,14,10],[-4,9,10.1],[13,21,8.3],[7,14,-4],[-20,12,-4]],
      [0xe5e6da,0xecebe0,0xcfdbd6,0xdce2d9,0xd8ded4],
      [
        [[.22,.11,.82],[.43,.19,.72],[.68,.14,.84]],
        [[.17,.22,.82],[.34,.24,.78],[.52,.43,.80],[.70,.54,.87]],
        [[.24,.16,.82],[.42,.18,.77],[.61,.22,.79]],[],
        [[.22,.22,.71],[.48,.21,.84],[.70,.17,.66]],
      ]);
    entrance(building,-10.7,7.1,6.5,{canopy:2.8,depth:1.6});
  },
};

function batchFacadeDetails(group) {
  const byMaterial = new Map();
  for (const child of [...group.children]) {
    if (child.isGroup) batchFacadeDetails(child);
    if (child.geometry !== cube || child.castShadow) continue;
    if (!byMaterial.has(child.material)) byMaterial.set(child.material, []);
    byMaterial.get(child.material).push(child);
  }
  for (const [finish, parts] of byMaterial) {
    if (parts.length < 5) continue;
    const batch = new T.InstancedMesh(cube, finish, parts.length);
    batch.receiveShadow = true;
    parts.forEach((part, index) => {
      part.updateMatrix();
      batch.setMatrixAt(index, part.matrix);
    });
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
    group.remove(...parts);
    group.add(batch);
  }
}

const arrowShape = new T.ShapeGeometry(new T.Shape(
  arrowOutline.map(([x,z])=>new T.Vector2(x,-z)),
));

function paintArrows(group, result, emphasized = false) {
  group.clear();
  for(const {x,z,angle} of routeArrows(result)){
    const scale = emphasized ? 1.23 : 1;
    const outline = mesh(group,arrowShape,0xfff5df,x,.81,z,false);
    outline.scale.set(1.24*scale,1.24*scale,1);
    outline.rotation.set(-Math.PI/2,0,-angle);
    const arrow = mesh(group,arrowShape,0xa73860,x,.85,z,false);
    arrow.scale.set(scale,scale,1);
    arrow.rotation.copy(outline.rotation);
  }
}

function paintRouteLine(group, nodes, color, emphasized = false) {
  for(let i=1;i<nodes.length;i++){
    const [x,z]=nodes[i-1];
    const [a,b]=nodes[i];
    const length=Math.hypot(a-x,b-z);
    const angle=-Math.atan2(b-z,a-x);
    const base=box(group,0xfff5df,(x+a)/2,emphasized?.60:.43,(z+b)/2,length+.24,.07,emphasized?3.35:2.15,false);
    const line=box(group,color,(x+a)/2,emphasized?.69:.50,(z+b)/2,length+.17,.09,emphasized?2.30:1.26,false);
    base.rotation.y=line.rotation.y=angle;
  }
}

function paintRoute(group, result, muted = false) {
  for (const child of [...group.children]) {
    group.remove(child);
    if (child.userData.dispose) child.geometry.dispose();
  }
  if (!result) return;
  const seen = new Set();
  for (const { from, place } of result.steps) {
    if (from === null) continue;
    const key = [from,place].sort().join(":");
    if (seen.has(key)) continue;
    seen.add(key);
    paintRouteLine(group,walkway(from,place),muted?0xa99d98:0xa73860);
  }
  const halo = new T.CylinderGeometry(1.95,1.95,.12,24);
  const dot = new T.CylinderGeometry(1.30,1.30,.16,24);
  const pathIds = new Set(result.steps.map(({place})=>place));
  for (const id of pathIds) {
    const [x,z] = places[id].gate;
    const endpoint = id === result.steps[0].place || id === result.steps.at(-1).place;
    if (!endpoint && !result.stops.includes(id)) continue;
    mesh(group,halo,0xfff6df,x,.54,z,false).userData.dispose=true;
    mesh(group,dot,endpoint?0xa73860:0x2f6b50,x,.65,z,false).userData.dispose=true;
  }
}

export function createScene(canvas, stage, onProject, onPick) {
  const context = canvas.getContext("webgl2", {alpha:true, antialias:true, powerPreference:"high-performance"});
  if (!context) throw new Error("WebGL2 unavailable");
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor(0xffffff,0);

  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xfffcf2,0xa0bec0,1.90));
  const light = new T.DirectionalLight(0xfff6e8,1.95);
  light.position.set(-105,145,85);
  light.castShadow=true;
  light.shadow.mapSize.set(2048,2048);
  Object.assign(light.shadow.camera,{left:-160,right:160,top:135,bottom:-135,near:10,far:380});
  light.shadow.normalBias=.5;
  light.shadow.bias=-.00035;
  scene.add(light);
  landscape(scene);
  addForecourtBuildings(scene);
  connectLauAndInternational(scene);
  connectBocAndLau(scene);
  connectLiAndLau(scene);
  const models = [];
  const frames = new Map();
  for (const [id, place] of Object.entries(places)) {
    const model=new T.Group();
    model.position.set(place.x,0,place.z);
    builders[id](model);
    if (Number(id) !== 6) batchFacadeDetails(model);
    model.userData.place=Number(id);
    scene.add(model);
    models.push(model);
    const bounds = new T.Box3().setFromObject(model);
    frames.set(Number(id),bounds.getBoundingSphere(new T.Sphere()));
  }
  const route=new T.Group();
  const directions=new T.Group();
  const highlightedLeg = new T.Group();
  const legDirections = new T.Group();
  scene.add(route,directions,highlightedLeg,legDirections);
  let currentRoute = null;
  let currentLeg = null;
  let showArrows = true;
  const selectRing = mesh(scene,new T.RingGeometry(1.6,2.4,35),0x356c55,0,.76,0,false);
  selectRing.rotation.x=-Math.PI/2;
  selectRing.visible=false;
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,1000);
  const origin = new T.Vector3(0,0,0);
  const offset = new T.Vector3();
  const ray = new T.Raycaster();
  const projected = new T.Vector3();
  const pointer = new T.Vector2();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const roofPitch=Math.PI/2-.001;
  const initial={yaw:.32,pitch:.64,zoom:1,x:0,y:3.5,z:0,lift:0};
  const goal={...initial};
  const view={...initial};
  let top=false;
  let orient=initial.yaw;
  let focused=null;
  let campusView=null;
  let legView=null;
  let width=0,height=0,frame=0,lastFrame=0,invalidated=true;

  const mapScale=pitch=>{
    const verticalSpan=T.MathUtils.lerp(132,168,T.MathUtils.smoothstep(pitch,.85,roofPitch));
    return Math.min(width/(width<520?292:285),height/verticalSpan);
  };
  const nearestYaw=(target,current)=>current+Math.atan2(Math.sin(target-current),Math.cos(target-current));

  function update(now) {
    frame=0;
    const blend=1-Math.exp(-Math.min(110,lastFrame?now-lastFrame:16.7)/92);
    lastFrame=now;
    let animating=false;
    for(const key of Object.keys(view)){
      const diff=goal[key]-view[key];
      if(Math.abs(diff)>.003 && !reduced){view[key]+=diff*blend;animating=true;}
      else view[key]=goal[key];
    }
    if(!width || !height) return;
    const size=mapScale(view.pitch)*view.zoom;
    camera.left=-width/(2*size);
    camera.right=width/(2*size);
    const lift=width<520?height*.105*view.lift/size:0;
    camera.top=height/(2*size)-lift;
    camera.bottom=-height/(2*size)-lift;
    camera.updateProjectionMatrix();
    origin.set(view.x,view.y,view.z);
    const radius=265;
    offset.set(Math.sin(view.yaw)*Math.cos(view.pitch),Math.sin(view.pitch),Math.cos(view.yaw)*Math.cos(view.pitch));
    camera.position.copy(origin).addScaledVector(offset,radius);
    camera.lookAt(origin);
    camera.updateMatrixWorld();
    renderer.shadowMap.needsUpdate=invalidated;
    invalidated=false;
    renderer.render(scene,camera);
    for(const [id,{x,y,z,labelOffset}] of Object.entries(places)){
      const [dx,dz]=labelOffset ?? [0,0];
      const anchor=T.MathUtils.lerp(y,1,T.MathUtils.smoothstep(view.pitch,1.15,roofPitch));
      projected.set(x+dx,anchor,z+dz).project(camera);
      onProject(Number(id),(projected.x+1)*width/2,(1-projected.y)*height/2,width,height);
    }
    document.querySelector("#compass svg").style.transform="rotate("+(-view.yaw*180/Math.PI)+"deg)";
    if(animating) redraw();
    else lastFrame=0;
  }

  function redraw() { if(!frame) frame=requestAnimationFrame(update); }
  new ResizeObserver(()=>{
    ({width,height}=stage.getBoundingClientRect());
    if(width&&height){renderer.setSize(width,height,false);redraw();}
  }).observe(stage);
  canvas.addEventListener("webglcontextrestored",()=>{
    invalidated=true;
    redraw();
  });

  function zoom(factor){
    goal.zoom=T.MathUtils.clamp(goal.zoom*factor,.72,focused===null?2.85:10);
    redraw();
  }
  function rotate(dx,dy) {
    goal.yaw-=dx*.008;
    if(!top) goal.pitch=T.MathUtils.clamp(goal.pitch+dy*.006,focused===null?.24:.12,1.5);
    redraw();
  }

  function focusPose(id, yaw){
    const {center,radius}=frames.get(id);
    const pitch=.53;
    const pixels=Math.min(width*.85,height*.93);
    return {
      yaw,pitch,x:center.x,y:center.y,z:center.z,lift:1,
      zoom:width&&height?T.MathUtils.clamp(pixels/(radius*2*mapScale(pitch)),1.3,7.2):2.2,
    };
  }

  function arrangeLeg(step) {
    const points = walkway(step.from,step.place);
    const xs = points.map(([x])=>x);
    const zs = points.map(([,z])=>z);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    const pitch=top?roofPitch:Math.max(.94,goal.pitch);
    const room=mapScale(pitch);
    const span=Math.max(34,Math.hypot(maxX-minX,maxZ-minZ)+16);
    Object.assign(goal,{
      x:(minX+maxX)/2,y:1,z:(minZ+maxZ)/2,pitch,lift:.7,
      zoom:room?T.MathUtils.clamp(Math.min(width*.83,height*.70)/(span*room),.72,2.85):1.5,
    });
  }

  function drawRoute() {
    paintRoute(route,currentRoute,Boolean(currentLeg));
    paintArrows(directions,currentRoute);
    directions.visible=showArrows && !currentLeg;
    highlightedLeg.clear();
    if(currentLeg) paintRouteLine(highlightedLeg,walkway(currentLeg.from,currentLeg.place),0xa73860,true);
    paintArrows(legDirections,currentLeg?{steps:[currentLeg]}:null,true);
    redraw();
  }

  const pointers=new Map();
  let traveled=0;
  let pinch=false;
  canvas.addEventListener("pointerdown",event=>{
    if(event.button !== 0 && event.button !== 1 && event.button !== 2) return;
    if(!pointers.size){traveled=0;pinch=false;}
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,pan:event.shiftKey||event.button!==0});
    if(pointers.size>1) pinch=true;
    canvas.setPointerCapture(event.pointerId);
  });
  window.addEventListener("pointermove",event=>{
    const old=pointers.get(event.pointerId);
    if(!old) return;
    const dx=event.clientX-old.x,dy=event.clientY-old.y;
    traveled+=Math.hypot(dx,dy);
    if(pointers.size>1){
      const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)[1];
      const prev=Math.hypot(old.x-other.x,old.y-other.y);
      const next=Math.hypot(event.clientX-other.x,event.clientY-other.y);
      if(prev>0) zoom(next/prev);
    }else if(focused===null&&(old.pan||event.shiftKey)){
      const scaling=(camera.right-camera.left)/width;
      const cos=Math.cos(view.yaw),sin=Math.sin(view.yaw);
      goal.x-=scaling*(dx*cos-dy*sin);
      goal.z-=scaling*(-dx*sin-dy*cos);
      redraw();
    }else rotate(dx,dy);
    pointers.set(event.pointerId,{...old,x:event.clientX,y:event.clientY});
  });
  window.addEventListener("pointerup",event=>{
    const active = pointers.delete(event.pointerId);
    if(!active||pinch||traveled>5||event.button!==0) return;
    const rect=canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(models,true)[0];
    let item=hit?.object;
    while(item&&!item.userData.place) item=item.parent;
    if(item) onPick(item.userData.place);
  });
  for(const name of ["pointercancel","lostpointercapture"]){
    canvas.addEventListener(name,event=>pointers.delete(event.pointerId));
  }
  canvas.addEventListener("contextmenu",event=>event.preventDefault());
  canvas.addEventListener("wheel",event=>{
    if(!event.ctrlKey && document.activeElement!==canvas && matchMedia("(max-width: 820px)").matches) return;
    event.preventDefault();
    zoom(Math.exp(-event.deltaY*(event.deltaMode===1?.042:.0013)));
  },{passive:false});
  canvas.addEventListener("keydown",event=>{
    const action={ArrowLeft:()=>rotate(-25,0),ArrowRight:()=>rotate(25,0),ArrowUp:()=>rotate(0,18),
      ArrowDown:()=>rotate(0,-18),"+":()=>zoom(1.22),"=":()=>zoom(1.22),"-":()=>zoom(1/1.22)}[event.key];
    if(action){event.preventDefault();action();}
  });

  return {
    zoom,
    reset(){
      if(currentLeg){
        arrangeLeg(currentLeg);
        redraw();
        return;
      }
      const pose=focused===null?initial:focusPose(focused,initial.yaw);
      Object.assign(goal,pose,{yaw:nearestYaw(top?0:pose.yaw,view.yaw)});
      if(top) goal.pitch=roofPitch;
      orient=pose.yaw;
      redraw();
    },
    north(){goal.yaw=nearestYaw(0,view.yaw);redraw();},
    mode(next){
      if(top===next) return;
      if(next) orient=goal.yaw;
      top=next;
      goal.pitch=next?roofPitch:focused===null?initial.pitch:.53;
      goal.yaw=nearestYaw(next?0:orient,view.yaw);
      redraw();
    },
    select(id){
      if(id===focused) return top;
      if(id!==null){
        if(!campusView) campusView={camera:{...view},top,orient};
        const heading=top?initial.yaw:view.yaw;
        Object.assign(goal,focusPose(id,nearestYaw(heading,view.yaw)));
        top=false;
        orient=goal.yaw;
        selectRing.position.set(places[id].gate[0],.76,places[id].gate[1]);
      } else if(campusView){
        ({top,orient}=campusView);
        Object.assign(goal,campusView.camera,{yaw:nearestYaw(campusView.camera.yaw,view.yaw)});
        campusView=null;
      }
      focused=id;
      selectRing.visible=id!==null;
      redraw();
      return top;
    },
    route(result){currentRoute=result;drawRoute();},
    directions(show){showArrows=show;directions.visible=show && !currentLeg;redraw();},
    previewLeg(step, restore = true){
      if(step){
        if(!legView) legView={camera:{...goal},top,orient};
        arrangeLeg(step);
      }else if(legView){
        if(restore){
          ({top,orient}=legView);
          Object.assign(goal,legView.camera,{yaw:nearestYaw(legView.camera.yaw,view.yaw)});
        }
        legView=null;
      }
      currentLeg=step;
      drawRoute();
      return top;
    },
  };
}



