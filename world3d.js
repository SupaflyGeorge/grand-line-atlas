// Grand Line Atlas V2.2 — 3D globe and illustrative destination scenes.
(async function () {
'use strict';
const status=document.createElement('div');
status.id='engine-status';status.setAttribute('role','status');status.textContent='Loading 3D atlas…';
document.body.append(status);
let T;
try { T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'); }
catch(e) {try {T=await import('https://unpkg.com/three@0.170.0/build/three.module.js');}catch(err){status.textContent='2D atlas · 3D library unavailable';console.warn(err);return;}}
let renderer;
try {renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}
catch(err){status.textContent='2D atlas · WebGL unavailable';console.warn(err);return;}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
renderer.domElement.id='world3d';renderer.domElement.setAttribute('aria-hidden','true');c.before(renderer.domElement);
const labels=document.createElement('canvas');labels.id='globe-labels';labels.setAttribute('aria-hidden','true');c.after(labels);
const labelCtx=labels.getContext('2d');
const TAU=Math.PI*2, DEG=Math.PI/180, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function random(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
function hash(x,y,z){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noise(x,y,z){let a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=x-a,v=y-b,w=z-c;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);let l=(p,q,t)=>p+(q-p)*t;return l(l(l(hash(a,b,c),hash(a+1,b,c),u),l(hash(a,b+1,c),hash(a+1,b+1,c),u),v),l(l(hash(a,b,c+1),hash(a+1,b,c+1),u),l(hash(a,b+1,c+1),hash(a+1,b+1,c+1),u),v),w);}
function fbm(x,y,z,oct=4){let a=.53,sum=0,n=0;for(let j=0;j<oct;j++){sum+=a*noise(x,y,z);n+=a;x=x*2.07+17.1;y=y*2.07-8.7;z=z*2.07+3.3;a*=.5;}return sum/n;}
function unit(l,b,r=1){l*=DEG;b*=DEG;return new T.Vector3(r*Math.cos(b)*Math.sin(l),r*Math.sin(b),r*Math.cos(b)*Math.cos(l));}
function canvas(w,h){let a=document.createElement('canvas');a.width=w;a.height=h;return a;}
function texture(a,color=true){const t=new T.CanvasTexture(a);t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
const globeScene=new T.Scene();globeScene.background=new T.Color('#030912');
const globeCamera=new T.OrthographicCamera(-1,1,1,-1,.1,50);globeCamera.position.z=8;
const world=new T.Group();world.rotation.order='XYZ';globeScene.add(world);
globeScene.add(new T.HemisphereLight('#c0ddf0','#416781',2.15));
const sun=new T.DirectionalLight('#fff1da',2.35);sun.position.set(-3,3,8);globeScene.add(sun);
const starR=random(717),stars=new Float32Array(900*3);
for(let i=0;i<900;i++){const q=unit(starR()*360,Math.asin(starR()*2-1)/DEG,19);stars.set(q.toArray(),i*3);}
const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.BufferAttribute(stars,3));
globeScene.add(new T.Points(starGeo,new T.PointsMaterial({color:'#b9cddd',size:1.0,sizeAttenuation:false,transparent:true,opacity:.68})));
let ancient=false,local=null,transition=null,planet,cloudMesh,routeMesh,gridMesh,calmMesh,activeMarker;
const palette={desert:['#bda16a','#e7c58a'],snow:['#b9d3da','#edf3f0'],volcanic:['#4e4541','#a87552'],tropical:['#426b47','#8da55d'],candy:['#b77375','#e7c18c'],urban:['#747f79','#b6a286'],giant:['#375d3c','#8ca15b'],sky:['#b7d7d8','#f5f0d5']};
function biome(i){return i===11?'desert':i===10?'snow':i===21?'volcanic':i===24?'candy':i===27||i===9?'giant':i===13?'sky':[14,15,18,19,22,26,33].includes(i)?'urban':'tropical';}
function coastPath(ctx,x,y,rx,ry,seed){ctx.beginPath();for(let k=0;k<=96;k++){let t=k/96*TAU,r=.85+.36*fbm(Math.cos(t)*2.8,Math.sin(t)*2.8,seed*.31,4)+.14*Math.sin(t*3+seed)+.065*Math.cos(t*7-seed);let px=x+Math.cos(t)*rx*r,py=y+Math.sin(t)*ry*r;k?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();}
function mapTextures(old){
 const W=2048,H=1024,a=canvas(W,H),b=canvas(W,H),ctx=a.getContext('2d'),height=b.getContext('2d');
 const ocean=canvas(1024,512),oc=ocean.getContext('2d'),im=oc.createImageData(1024,512);for(let y=0;y<512;y++){let b=Math.PI/2-y/511*Math.PI,cb=Math.cos(b),sb=Math.sin(b);for(let x=0;x<1024;x++){let l=x/1023*TAU,X=Math.sin(l)*cb,Y=sb,Z=Math.cos(l)*cb;let n=fbm(X*5,Y*5,Z*5,4),fine=noise(X*94,Y*94,Z*94),k=(y*1024+x)*4;im.data[k]=13+n*13+fine*3;im.data[k+1]=48+n*34+fine*5;im.data[k+2]=79+n*43+fine*6;im.data[k+3]=255;}}oc.putImageData(im,0,0);ctx.drawImage(ocean,0,0,W,H);
height.fillStyle='#000';height.fillRect(0,0,W,H);
 const xx=l=>((l%360+360)%360)/360*W,yy=b=>(90-b)/180*H;
 function land(l,b,s,i,small=false){let x=xx(l),y=yy(b),rx=s*W/360*(old?1.45:1)/Math.max(.35,Math.cos(b*DEG)),ry=s*H/180*(old?1.45:1)*(.55+hash(i,17,8)*.7);
  const pal=palette[small?'tropical':biome(i)];
  for(let wrap of [-W,0,W]){let X=x+wrap;
   coastPath(ctx,X,y,rx*1.16,ry*1.16,i);ctx.fillStyle='#307d8e';ctx.fill();
   coastPath(ctx,X,y,rx*1.04,ry*1.04,i);ctx.fillStyle='#c1b28a';ctx.fill();
   coastPath(ctx,X,y,rx,ry,i);let gr=ctx.createRadialGradient(X-rx*.25,y-ry*.2,0,X,y,Math.max(rx,ry));gr.addColorStop(0,pal[1]);gr.addColorStop(.42,pal[0]);gr.addColorStop(1,small?'#4c6847':pal[0]);ctx.fillStyle=gr;ctx.fill();
   ctx.save();ctx.clip();let r=random(i+918);for(let j=0;j<Math.max(12,s*24);j++){let px=X+(r()-.5)*rx*2,py=y+(r()-.5)*ry*2,rr=rx*(.04+r()*.16);ctx.fillStyle=r()>.5?'#e1d3a328':'#102c2842';ctx.beginPath();ctx.ellipse(px,py,rr,rr*.32,r()*TAU,0,TAU);ctx.fill();}ctx.restore();
   coastPath(height,X,y,rx,ry,i);let h=height.createRadialGradient(X,y,0,X,y,Math.max(rx,ry));h.addColorStop(0,'#bdbdbd');h.addColorStop(.55,'#555');h.addColorStop(1,'#141414');height.fillStyle=h;height.fill();
  }
 }
 const r=random(42);for(let i=0;i<300;i++)land(r()*360,r()*150-75,.13+r()*.43,i+100,true);
 // Mountainous Red Line; avoid regular horizontal stripes.
 for(const l of [0,180])for(let shift of [-W,0,W]){let x=xx(l)+shift;
  for(let target of [ctx,height]){target.beginPath();for(let y=0;y<=H;y+=2){let t=y/H*5,d=12+noise(t,0,l)*8+fbm(t*3,2,l,4)*9;target.lineTo(x-d*(old?1.15:1),y);}for(let y=H;y>=0;y-=2){let t=y/H*5,d=11+noise(t,9,l)*9+fbm(t*3,7,l,4)*9;target.lineTo(x+d*(old?1.15:1),y);}target.closePath();target.fillStyle=target===height?'#dadada':'#925e46';target.fill();target.save();target.clip();
   if(target===ctx){let rng=random(177+l);for(let k=0;k<1800;k++){let Y=rng()*H,X=x+(rng()-.5)*68,rw=1+rng()*6,rh=3+rng()*15;target.fillStyle=['#5c44354d','#c4906866','#ab70514d','#e0b38c38'][k%4];target.beginPath();target.ellipse(X,Y,rw,rh,rng()*.8-.4,0,TAU);target.fill();}}
   else {let gr=target.createLinearGradient(x-26,0,x+26,0);gr.addColorStop(0,'#202020');gr.addColorStop(.25,'#a0a0a0');gr.addColorStop(.5,'#eee');gr.addColorStop(.75,'#b0b0b0');gr.addColorStop(1,'#202020');target.fillStyle=gr;target.fillRect(x-34,0,68,H);}target.restore();
  }
 }
 places.forEach((a,i)=>land(a[1],a[2],i===27?3.7:[11,25].includes(i)?3.0:[14,22,24,26].includes(i)?1.65:1.02,i));
 return {color:texture(a),bump:texture(b,false),pixels:height.getImageData(0,0,W,H).data,W,H};
}
function sphere(r,cols,rows,heights){const pos=[],norm=[],uv=[],idx=[];for(let j=0;j<=rows;j++){let b=-90+j/rows*180;for(let i=0;i<=cols;i++){let l=i/cols*360,n=unit(l,b),e=0;if(heights){let x=Math.min(heights.W-1,Math.floor(i/cols*heights.W)),y=Math.min(heights.H-1,Math.floor((1-j/rows)*heights.H));e=heights.pixels[(y*heights.W+x)*4]/255*.014;}pos.push(n.x*(r+e),n.y*(r+e),n.z*(r+e));norm.push(n.x,n.y,n.z);uv.push(i/cols,j/rows);if(j<rows&&i<cols){let a=j*(cols+1)+i,k=cols+1;idx.push(a,a+1,a+k,a+1,a+k+1,a+k);}}}let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);if(heights)g.computeVertexNormals();return g;}
function buildPlanet(){if(planet){world.remove(planet);planet.geometry.dispose();planet.material.map.dispose();planet.material.bumpMap.dispose();planet.material.dispose();}const maps=mapTextures(ancient);planet=new T.Mesh(sphere(1,384,192,maps),new T.MeshStandardMaterial({map:maps.color,bumpMap:maps.bump,bumpScale:.007,roughness:.62,metalness:.015}));world.add(planet);}
buildPlanet();
const cloudCanvas=canvas(1024,512),cloudCtx=cloudCanvas.getContext('2d'),cloudPixels=cloudCtx.createImageData(1024,512);
for(let y=0;y<512;y++){let b=Math.PI/2-y/511*Math.PI,cb=Math.cos(b),sb=Math.sin(b);for(let x=0;x<1024;x++){let l=x/1023*TAU,X=Math.sin(l)*cb,Y=sb,Z=Math.cos(l)*cb;let q=fbm(X*3.4+31,Y*3.4,Z*3.4,4),warp=fbm(X*5+7,Y*5+9,Z*5,3)-.5;let body=fbm(X*9+warp*2,Y*12+warp*2,Z*9,5),detail=noise(X*110,Y*110,Z*110);let coverage=clamp((q*.47+body*.53-.49)*3.2,0,.74);let alpha=coverage*clamp((body-.37)*2.8,0,1)*(.75+detail*.25);let k=(y*1024+x)*4;cloudPixels.data[k]=244;cloudPixels.data[k+1]=249;cloudPixels.data[k+2]=250;cloudPixels.data[k+3]=Math.round(alpha*255);}}
cloudCtx.putImageData(cloudPixels,0,0);cloudMesh=new T.Mesh(sphere(1.012,160,80),new T.MeshStandardMaterial({map:texture(cloudCanvas),transparent:true,opacity:.87,depthWrite:false,roughness:1}));cloudMesh.renderOrder=2;world.add(cloudMesh);
const atmosphere=new T.Mesh(sphere(1.023,128,64),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,vertexShader:'varying vec3 n; varying vec3 v; void main(){n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n; varying vec3 v; void main(){float r=pow(1.-max(0.,dot(normalize(n),normalize(v))),3.5);gl_FragColor=vec4(.18,.44,.76,r*.25);}'}));atmosphere.renderOrder=3;world.add(atmosphere);
function pathLine(arr,color,opacity=1){let geom=new T.BufferGeometry().setFromPoints(arr);return new T.Line(geom,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));}
function latitude(b,r=1.03){return Array.from({length:361},(_,i)=>unit(i,b,r));}
const routeIndices=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,34,14,15,14,16,17,32,33,18,17,20,21,22,23,24,25,26,27];
const path=[];for(let k=1;k<routeIndices.length;k++){let a=places[routeIndices[k-1]],b=places[routeIndices[k]],dl=((b[1]-a[1]+540)%360)-180;for(let j=0;j<=16;j++)path.push(unit(a[1]+dl*j/16,a[2]+(b[2]-a[2])*j/16,1.027));}
routeMesh=pathLine(path,'#eac07b',.86);world.add(routeMesh);
gridMesh=new T.Group();for(let b=-75;b<=75;b+=15)gridMesh.add(pathLine(latitude(b),'#8cb6c9',.25));for(let l=0;l<360;l+=15)gridMesh.add(pathLine(Array.from({length:181},(_,i)=>unit(l,i-90,1.03)),'#8cb6c9',.25));world.add(gridMesh);
calmMesh=new T.Group();for(let b of [-10,-7,7,10])calmMesh.add(pathLine(latitude(b),'#a4c6ce',.28));world.add(calmMesh);
const pins=new T.Group();places.forEach((a,i)=>{let m=new T.Mesh(new T.SphereGeometry(.0045,8,6),new T.MeshBasicMaterial({color:'#f0d6a0'}));m.position.copy(unit(a[1],a[2],1.016));pins.add(m);});world.add(pins);
activeMarker=new T.Mesh(new T.SphereGeometry(.012,12,8),new T.MeshBasicMaterial({color:'#ffe3a1'}));world.add(activeMarker);
const ui=document.createElement('div');ui.id='explore-controls';ui.innerHTML='<div class="explore-row"><button id="descend" disabled>↓ Explore island</button><button id="historical" aria-pressed="false">Historical waters</button></div><div id="local-controls" hidden><div class="explore-row"><button id="orbit-return">↑ Return to orbit</button><select id="landmark-select" aria-label="Landmark"></select></div><div id="local-caption"></div></div><div id="history-caption" hidden>Void Century comparison · illustrative 200 m lower sea level, not a reconstructed canon map.</div>';
document.body.append(ui);const descend=ui.querySelector('#descend'),historical=ui.querySelector('#historical'),localControls=ui.querySelector('#local-controls'),landmarkSelect=ui.querySelector('#landmark-select'),localCaption=ui.querySelector('#local-caption'),historyCaption=ui.querySelector('#history-caption');
const localCamera=new T.PerspectiveCamera(42,1,.25,4000);
const mat=(color,roughness=.9)=>new T.MeshStandardMaterial({color,roughness});
function mesh(group,geometry,material,x,y,z){let m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;}
function cylinder(group,a,b,r1,r2,material){const v=new T.Vector3().subVectors(b,a);const m=mesh(group,new T.CylinderGeometry(r2,r1,v.length(),12),material,...a.clone().add(b).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m;}
function organicGeometry(r,detail,seed){let g=new T.IcosahedronGeometry(r,detail),a=g.attributes.position;for(let k=0;k<a.count;k++){let x=a.getX(k)/r,y=a.getY(k)/r,z=a.getZ(k)/r,n=.77+fbm(x*2+seed,y*2,z*2,3)*.45;a.setXYZ(k,x*r*n,y*r*n,z*r*n);}g.computeVertexNormals();return g;}
function tree(group,x,y,z,scale,r){const bark=mat('#785943'),leaf=mat('#48663a'),leaf2=mat('#63824b');const trunk=mesh(group,new T.CylinderGeometry(.26*scale,.53*scale,5.8*scale,9),bark,x,y+2.9*scale,z);trunk.rotation.z=(r()-.5)*.14;for(let k=0;k<4;k++){let a=r()*TAU,rr=(1.9+r()*.8)*scale,m=mesh(group,organicGeometry(rr,1,k+3),k%2?leaf2:leaf,x+Math.cos(a)*scale*1.1,y+(4.3+k*.62)*scale,z+Math.sin(a)*scale*1.1);m.scale.set(1.05,.83,1.05);}}
function boxAt(group,x,y,z,w,h,d,m){return mesh(group,new T.BoxGeometry(w,h,d),m,x,y,z);}
function roof(group,x,y,z,w,d,h,m,hip=false){let p=[-w/2,0,-d/2,w/2,0,-d/2,w/2,0,d/2,-w/2,0,d/2,-w*(hip?.29:.5),h,0,w*(hip?.29:.5),h,0];let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex([0,4,5,0,5,1,3,2,5,3,5,4,0,3,4,1,5,2,0,1,2,0,2,3]);g.computeVertexNormals();let roofMat=m.clone();roofMat.side=T.DoubleSide;return mesh(group,g,roofMat,x,y,z);}
function house(group,x,y,z,s,theme){let w=s*(.85+hash(Math.round(x),Math.round(z),1)*.3),d=s*.78,H=s*.63;let wall=mat(theme==='wano'?'#e1cba6':theme==='desert'?'#bc986a':theme==='giant'?'#96734f':'#d1bda1'),tile=mat(theme==='wano'?'#455e68':theme==='desert'?'#c0a176':theme==='giant'?'#73503c':'#805345'),trim=mat('#5e5140'),glass=mat('#35444b');boxAt(group,x,y+H/2,z,w,H,d,wall);boxAt(group,x,y+.13*s,z,w*1.04,.22*s,d*1.04,mat('#817766'));if(theme==='desert'){boxAt(group,x,y+H+.04*s,z,w*1.08,.14*s,d*1.1,tile);}else{roof(group,x,y+H,z,w*1.22,d*1.2,s*.38,tile,theme==='wano');boxAt(group,x,y+H,z,w*1.25,.07*s,d*1.22,trim);}boxAt(group,x,y+H*.32,z+d*.505,w*.18,H*.63,.05*s,trim);for(let q of [-1,1]){boxAt(group,x+q*w*.30,y+H*.62,z+d*.507,w*.16,H*.22,.055*s,glass);boxAt(group,x+q*w*.30,y+H*.62,z+d*.54,w*.21,.035*s,.07*s,trim);}if(theme==='wano'||theme==='giant'){for(let q of [-1,1])boxAt(group,x+q*w*.47,y+H/2,z+d*.51,.06*s,H,.06*s,trim);}}
function castle(group,x,y,z,s,theme){let tile=mat(theme==='wano'?'#405866':theme==='desert'?'#bd9869':'#745441'),wall=mat(theme==='wano'?'#e1d3af':'#c5b49a'),trim=mat('#66513d');boxAt(group,x,y+s*.08,z,s*1.16,s*.16,s*.96,mat('#8c8979'));for(let k=0;k<4;k++){let W=s*(1-k*.17),D=W*.78,cy=y+s*.16+k*s*.34,H=s*.29;boxAt(group,x,cy+H/2,z,W,H,D,wall);if(theme==='desert'){boxAt(group,x,cy+H,z,W*1.08,.08*s,D*1.08,tile);}else{roof(group,x,cy+H,z,W*1.21,D*1.21,s*.20,tile,true);boxAt(group,x,cy+H,z,W*1.24,.045*s,D*1.24,trim);}for(let n=-1;n<=1;n++)boxAt(group,x+n*W*.29,cy+H*.55,z+D*.505,W*.10,H*.32,.025*s,trim);}}
function waterMaterial(heightMap,span){return new T.ShaderMaterial({uniforms:{terrain:{value:heightMap},extent:{value:span},time:{value:0},sunDir:{value:new T.Vector3(-.44,.77,.42).normalize()}},vertexShader:'varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`varying vec3 wp;uniform sampler2D terrain;uniform float extent;uniform float time;uniform vec3 sunDir;
void main(){vec2 p=wp.xz;float wave=sin(p.x*.19+p.y*.12+time*.62)+.45*sin(p.x*.51-p.y*.27-time*.8)+.25*sin(p.x*.89+p.y*.71+time*.5);vec3 n=normalize(vec3(.06*cos(p.x*.19+p.y*.12+time*.62)+.035*cos(p.x*.51-p.y*.27-time*.8),1.,.06*cos(p.y*.23-p.x*.12-time*.5)));vec3 v=normalize(cameraPosition-wp);float f=pow(1.-max(dot(n,v),0.),3.);vec2 uv=p/extent+.5;float h=-75.;if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.))))h=texture2D(terrain,vec2(uv.x,1.-uv.y)).r*250.-75.;float depth=max(0.,wp.y-h);vec3 col=mix(vec3(.10,.43,.43),vec3(.025,.16,.24),smoothstep(0.,34.,depth));col=mix(col,vec3(.38,.56,.65),f*.55);col+=pow(max(0.,dot(reflect(-sunDir,n),v)),120.)*.28+wave*.008;float foam=(1.-smoothstep(.1,2.1,depth))*smoothstep(-.2,.8,wave);col=mix(col,vec3(.78,.88,.82),foam*.7);float haze=1.-exp(-length(cameraPosition-wp)*.0006);col=mix(col,vec3(.58,.72,.77),haze*.6);gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});}
function makeLocal(i){
 const scene=new T.Scene();scene.background=new T.Color('#91b5c6');scene.fog=new T.FogExp2('#a4bdc5',.00075);
 scene.add(new T.HemisphereLight('#d7edff','#82775c',1.45));const light=new T.DirectionalLight('#fff0d3',3.0);light.position.set(-190,310,170);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-310;light.shadow.camera.right=310;light.shadow.camera.top=310;light.shadow.camera.bottom=-310;light.shadow.camera.near=1;light.shadow.camera.far=1000;light.shadow.normalBias=.65;light.shadow.bias=-.0001;scene.add(light);
 const group=new T.Group();scene.add(group);const type=biome(i),pal=palette[type],r=random(810+i*123),phase=r()*TAU,landmarks=[];
 const seaY=ancient?-12:0;
 const radius=type==='giant'?245:210,peak=type==='snow'?135:i===25?132:type==='giant'?84:type==='desert'?62:76;
 function h(x,z){let a=Math.atan2(z,x),rr=Math.hypot(x,z);const stretch=i===11?1.35:i===14?.82:1;rr=Math.hypot(x/stretch,z*stretch);let edge=radius*(.92+.20*fbm(Math.cos(a)*2.6,Math.sin(a)*2.6,i*.63,4)+.13*Math.sin(a*3+phase));let t=1-rr/edge;let n=fbm(x*.016,z*.016,i*1.9,4),fine=fbm(x*.055,z*.055,i+17,3);let m=Math.max(0,1-Math.hypot(x+48,z+62)/130);let m2=Math.max(0,1-Math.hypot(x-72,z+50)/100);let interior=Math.max(0,t);let v=t*38-7+interior*(n-.5)*28+Math.pow(m,1.8)*peak*(.75+.5*fine)+Math.pow(m2,2)*peak*.46+(fine-.5)*5;if(i===25)v+=interior*10;if(type==='desert')v+=interior*Math.sin(x*.075+z*.029+n*3)*7;return v;}
 const N=160,span=720,geo=new T.PlaneGeometry(span,span,N,N);geo.rotateX(-Math.PI/2);let pos=geo.attributes.position,colors=[],base=new T.Color(pal[0]),high=new T.Color(pal[1]),sand=new T.Color('#c5b18d'),rock=new T.Color(type==='volcanic'?'#554943':'#83796a'),snow=new T.Color('#e7e9df');
 for(let j=0;j<pos.count;j++){let x=pos.getX(j),z=pos.getZ(j),v=h(x,z);pos.setY(j,v);let slope=Math.hypot(h(x+2,z)-h(x-2,z),h(x,z+2)-h(x,z-2))*.25;let n=fbm(x*.035,z*.035,i+13,3);let col=base.clone().lerp(high,clamp(n*.7+(v-15)/peak*.3,0,1));col.lerp(rock,clamp((slope-.42)*1.2,0,.9));if(v<7)col.lerp(sand,1-clamp((v-1)/6,0,1));if(type==='snow'||i===25)col.lerp(snow,clamp((v-(type==='snow'?45:102))/25,0,1));col.multiplyScalar(.81+n*.34);colors.push(col.r,col.g,col.b);}geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 let grain=canvas(128,128),gc=grain.getContext('2d'),gi=gc.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){let u=x/127*TAU,v=y/127*TAU,n=fbm(Math.cos(u)*4+Math.cos(v)*2,Math.sin(u)*4+Math.sin(v)*2,Math.cos(v)*3,4),k=(y*128+x)*4;gi.data[k]=gi.data[k+1]=gi.data[k+2]=190+n*65;gi.data[k+3]=255;}gc.putImageData(gi,0,0);let groundTexture=texture(grain,false);groundTexture.wrapS=groundTexture.wrapT=T.RepeatWrapping;groundTexture.repeat.set(20,20);let terrain=mesh(group,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,map:groundTexture,bumpMap:groundTexture,bumpScale:.48}),0,0,0);
 let hm=canvas(192,192),hc=hm.getContext('2d'),im=hc.createImageData(192,192);for(let y=0;y<192;y++)for(let x=0;x<192;x++){let v=h((x/191-.5)*span,(y/191-.5)*span),k=(y*192+x)*4;im.data[k]=im.data[k+1]=im.data[k+2]=clamp((v+75)/250*255,0,255);im.data[k+3]=255;}hc.putImageData(im,0,0);let heightMap=texture(hm,false);
 const water=mesh(group,new T.PlaneGeometry(4200,4200),waterMaterial(heightMap,span),0,seaY,0);water.rotation.x=-Math.PI/2;water.castShadow=false;water.receiveShadow=false;
 const sky=new T.Mesh(new T.SphereGeometry(1800,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 dir;void main(){float h=max(0.,normalize(dir).y);vec3 c=mix(vec3(.63,.75,.79),vec3(.20,.43,.62),pow(h,.55));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }));scene.add(sky);
 const stone=mat(type==='volcanic'?'#514a45':'#827d6d');for(let k=0;k<65;k++){let a=r()*TAU,x=Math.cos(a)*radius*(.58+r()*.4),z=Math.sin(a)*radius*(.58+r()*.4),y=h(x,z);if(y<1||y>55)continue;let size=1.6+r()*4.6,m=mesh(group,organicGeometry(size,1,k),stone,x,y+size*.15,z);m.scale.set(1.35,.65,.8);m.rotation.y=r()*TAU;}
 function add(name,x,y,z,d=70){landmarks.push({name,target:new T.Vector3(x,y,z),distance:d});}
 add('Island overview',0,24,0,620);
 const villageX=54,villageZ=52,vy=h(villageX,villageZ);
 if(!['desert','snow','volcanic','urban'].includes(type)){for(let k=0;k<165;k++){let x=(r()-.5)*radius*1.55,z=(r()-.5)*radius*1.55,y=h(x,z);if(y>7&&Math.hypot(x-villageX,z-villageZ)>38&&Math.hypot(x,z)>32)tree(group,x,y,z,.6+r()*.8,r);}}
 if(i===27){
  const y=h(0,0),bark=mat('#765338'),foliage=mat('#486d3d'),lightLeaf=mat('#78934f');
  const points=[new T.Vector3(0,y,0),new T.Vector3(-4,y+65,2),new T.Vector3(3,y+137,-3),new T.Vector3(-2,y+215,4),new T.Vector3(8,y+278,0)];
  for(let k=0;k<4;k++){cylinder(group,points[k],points[k+1],30-k*5,25-k*5,bark);for(let q=0;q<9;q++){let a=q/9*TAU,rad=24-k*4;let A=points[k].clone().add(new T.Vector3(Math.cos(a)*rad,0,Math.sin(a)*rad)),B=points[k+1].clone().add(new T.Vector3(Math.cos(a+.12)*(rad-4),0,Math.sin(a+.12)*(rad-4)));cylinder(group,A,B,3.7-k*.5,2.6-k*.4,bark);}}
  for(let k=0;k<9;k++){let a=k/9*TAU;let root=new T.Vector3(Math.cos(a)*66,h(Math.cos(a)*66,Math.sin(a)*66)+2,Math.sin(a)*66);cylinder(group,new T.Vector3(0,y+18,0),root,9,3,bark);}
  for(let level=0;level<3;level++){let Y=y+95+level*72;for(let k=0;k<6;k++){let a=k/6*TAU+level*.7,L=65-level*7;let start=new T.Vector3(0,Y,0),mid=new T.Vector3(Math.cos(a)*L*.55,Y+9,Math.sin(a)*L*.55),end=new T.Vector3(Math.cos(a)*L,Y+26,Math.sin(a)*L);cylinder(group,start,mid,7-level,4,bark);cylinder(group,mid,end,4,1.8,bark);for(let n=0;n<3;n++){let m=mesh(group,organicGeometry(24+r()*15,2,level*19+k*3+n),n%2?lightLeaf:foliage,end.x+(r()-.5)*35,end.y+5+r()*10,end.z+(r()-.5)*35);m.scale.set(1.12,.58,1);}}
   const deck=mesh(group,organicGeometry(26-level*3,2,level+27),mat('#8c7049'),0,Y+3,0);deck.scale.y=.17;for(let n=0;n<6;n++){let a=n/6*TAU;house(group,Math.cos(a)*13,Y+6.4,Math.sin(a)*13,5,'giant');}
  }
  add('Adam Tree · roots',0,y+12,0,100);add('Adam Tree · giant settlement',0,y+101,0,135);add('Adam Tree · upper branches',0,y+175,0,145);add('Adam Tree · canopy',0,y+257,0,150);
 }else if(i===25){
  // A stepped capital, pagoda, mountain shrine, and offshore Onigashima-inspired silhouette.
  for(let k=0;k<28;k++){let x=villageX+(k%7-3)*11,z=villageZ+(Math.floor(k/7)-1.5)*12;house(group,x,h(x,z),z,8,'wano');}
  castle(group,villageX,vy,villageZ,28,'wano');for(let k=0;k<38;k++){let a=r()*TAU,rr=45+r()*44,x=villageX+Math.cos(a)*rr,z=villageZ+Math.sin(a)*rr,y=h(x,z);if(y<5)continue;mesh(group,new T.CylinderGeometry(.3,.55,6,8),mat('#725340'),x,y+3,z);for(let q=0;q<3;q++){let m=mesh(group,organicGeometry(3.4+r()*1.7,1,k+q),mat(q%2?'#cb8f9e':'#e7b5ba'),x+(r()-.5)*3,y+5.8+q*.8,z+(r()-.5)*3);m.scale.y=.7;}}add('Flower Capital',villageX,vy+10,villageZ,115);
  castle(group,-48,h(-48,-62),-62,14,'wano');add('Mountain shrine',-48,h(-48,-62)+8,-62,95);
  let skull=mesh(group,new T.IcosahedronGeometry(23,2),mat('#6a5b51'),225,11,-95);skull.scale.set(1.15,.75,.9);for(let s of [-1,1]){mesh(group,new T.SphereGeometry(6,12,8),mat('#302e2e'),225+s*9,14,-75);const a=new T.Vector3(225+s*17,20,-95),b=new T.Vector3(225+s*31,42,-95);cylinder(group,a,b,5,0,mat('#ab9b79'));}add('Onigashima',225,12,-95,95);
 }else if(i===11){for(let k=0;k<18;k++){let x=villageX+(k%6-2.5)*13,z=villageZ+(Math.floor(k/6)-1)*14;house(group,x,h(x,z),z,9,'desert');}castle(group,villageX,vy,villageZ,35,'desert');add('Alubarna · royal palace',villageX,vy+12,villageZ,120);}
 else if(i===10){castle(group,-48,h(-48,-62),-62,26,'snow');add('Drum Castle',-48,h(-48,-62)+10,-62,115);}
 else if(i===26){for(let k=0;k<6;k++){let a=k/6*TAU,x=Math.cos(a)*32,z=Math.sin(a)*32;mesh(group,new T.SphereGeometry(12,24,16),mat('#d1dce0',.35),x,h(x,z)+13,z);mesh(group,new T.CylinderGeometry(6,7,13,16),mat('#5b8292'),x,h(x,z)+6,z);}mesh(group,new T.TorusGeometry(48,3,8,48),mat('#c4dce4',.25),0,54,0).rotation.x=Math.PI/2;add('Egghead · laboratory complex',0,35,0,135);}
 else if(i===14){for(let k=0;k<32;k++){let x=(k%8-3.5)*13,z=(Math.floor(k/8)-1.5)*17+38;house(group,x,h(x,z),z,9,'urban');}castle(group,0,h(0,32),32,25,'urban');add('Water 7 · shipwright district',0,h(0,32)+10,32,130);}
 else if(i===24){for(let k=0;k<10;k++){let a=k/10*TAU,x=Math.cos(a)*58,z=Math.sin(a)*58;let m=mesh(group,new T.CylinderGeometry(9,10,16+r()*15,12),mat(k%2?'#d9a0a3':'#e5c690'),x,h(x,z)+12,z);mesh(group,new T.SphereGeometry(10,16,10),mat('#ebd8b2'),x,m.position.y+10,z);}castle(group,0,h(0,0),0,37,'candy');add('Whole Cake Chateau',0,h(0,0)+18,0,140);}
 else if(i===22||i===19||i===18||i===15||i===33){castle(group,villageX,vy,villageZ,36,'urban');add(i===22?'Dressrosa · royal district':i===19?'Mary Geoise · Pangaea Castle':i===18?'Marineford · fortress':i===15?'Enies Lobby · judicial tower':'Impel Down · entrance',villageX,vy+12,villageZ,125);}
 else if(i===23){const elephant=mesh(group,new T.SphereGeometry(52,32,24),mat('#7c7770'),0,18,0);elephant.scale.set(1.6,.8,.75);for(let x of [-42,42])for(let z of [-23,23])mesh(group,new T.CylinderGeometry(9,12,88,12),mat('#77756c'),x,-25,z);mesh(group,new T.SphereGeometry(27,24,16),mat('#7c7770'),78,17,0);cylinder(group,new T.Vector3(90,12,0),new T.Vector3(110,-22,0),9,4,mat('#7c7770'));for(let k=0;k<9;k++){let a=k/9*TAU;house(group,Math.cos(a)*25,56,Math.sin(a)*20,8,'urban');}add('Zunesha · Mokomo Dukedom',0,60,0,145);}
 else {for(let k=0;k<16;k++){let x=villageX+(k%4-1.5)*12,z=villageZ+(Math.floor(k/4)-1.5)*12;house(group,x,h(x,z),z,7,type);}add(i===0?'Foosha · harbor village':i===13?'Skypiea · cloud settlement':i===20?'Fish-Man Island · symbolic settlement':'Settlement · illustrative',villageX,vy+6,villageZ,95);}
 add('Coastline',-radius*.68,h(-radius*.68,0)+3,0,90);
 return {i,scene,group,landmarks,water,heightMap,groundTexture,target:new T.Vector3(0,24,0),targetGoal:new T.Vector3(0,24,0),distance:740,distanceGoal:570,az:.68,elevation:.55};
}
function disposeLocal(){if(!local)return;local.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of [].concat(o.material))m.dispose();}});local.heightMap.dispose();local.groundTexture.dispose();local=null;}
function selectLandmark(n){if(!local)return;let a=local.landmarks[n];if(!a)return;landmarkSelect.value=String(n);local.targetGoal.copy(a.target);local.distanceGoal=a.distance;}
function openLocal(i){disposeLocal();local=makeLocal(i);document.body.classList.add('local-exploring');renderer.shadowMap.needsUpdate=true;localControls.hidden=false;descend.hidden=true;landmarkSelect.replaceChildren(...local.landmarks.map((a,n)=>new Option(a.name,n)));localCaption.textContent=places[i][0]+' · fan-built terrain and landmarks; not official geography or scale.';status.textContent='3D island view';c.style.cursor='grab';}
function leaveLocal(){transition=null;disposeLocal();document.body.classList.remove('local-exploring');localControls.hidden=true;descend.hidden=false;status.textContent='WebGL · 3D globe';}
descend.onclick=()=>{if(selected<0||transition)return;transition={i:selected,start:performance.now()};goal=[lon,lat,Math.max(zoom,4.5)];descend.disabled=true;status.textContent='Descending toward '+places[selected][0]+'…';};
ui.querySelector('#orbit-return').onclick=leaveLocal;landmarkSelect.onchange=()=>selectLandmark(+landmarkSelect.value);
historical.onclick=()=>{ancient=!ancient;historical.setAttribute('aria-pressed',String(ancient));historyCaption.hidden=!ancient;buildPlanet();if(local)local.water.position.y=ancient?-12:0;};
let dragPoint=null,pointers=new Map(),pinchDist=0;
function stop(e){e.stopImmediatePropagation();e.preventDefault();}
c.addEventListener('pointerdown',e=>{if(!local)return;stop(e);c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);dragPoint=[e.clientX,e.clientY];pinchDist=0;},true);
c.addEventListener('pointermove',e=>{if(!local||!pointers.has(e.pointerId))return;stop(e);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){let [a,b]=pointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinchDist)local.distanceGoal=clamp(local.distanceGoal*pinchDist/d,24,1000);pinchDist=d;return;}if(dragPoint){local.az-=(e.clientX-dragPoint[0])*.007;local.elevation=clamp(local.elevation+(e.clientY-dragPoint[1])*.006,.08,1.43);}dragPoint=[e.clientX,e.clientY];},true);
for(const name of ['pointerup','pointercancel'])c.addEventListener(name,e=>{if(!local)return;stop(e);pointers.delete(e.pointerId);dragPoint=pointers.size?[...pointers.values()][0]:null;pinchDist=0;},true);
c.addEventListener('wheel',e=>{if(!local)return;stop(e);local.distanceGoal=clamp(local.distanceGoal*Math.exp(e.deltaY*.0012),24,1000);},{capture:true,passive:false});
for(const [id,k] of [['plus',.74],['minus',1.35]])document.getElementById(id).addEventListener('click',e=>{if(local){e.stopImmediatePropagation();local.distanceGoal=clamp(local.distanceGoal*k,24,1000);}},true);
document.getElementById('home').addEventListener('click',()=>{if(local||transition)leaveLocal();},true);
let width=0,height=0;
function resize3(){let W=c.clientWidth,H=c.clientHeight;if(!W||!H)return;if(W===width&&H===height)return;width=W;height=H;renderer.setSize(W,H,false);renderer.domElement.style.width=W+'px';renderer.domElement.style.height=H+'px';const d=Math.min(devicePixelRatio||1,1.6);labels.width=W*d;labels.height=H*d;labels.style.width=W+'px';labels.style.height=H+'px';labelCtx.setTransform(d,0,0,d,0,0);localCamera.aspect=W/H;localCamera.updateProjectionMatrix();}
function drawLabels(){labelCtx.clearRect(0,0,width,height);if(local)return;labelCtx.font='12px Georgia';labelCtx.textBaseline='alphabetic';labelCtx.lineWidth=3;labelCtx.strokeStyle='#08121b';labelCtx.fillStyle='#f5e1b4';let used=[],projected=[];const major=[0,7,11,14,17,19,22,25,27,29];world.updateMatrixWorld(true);globeCamera.updateMatrixWorld(true);
 const order=[...places.keys()].sort((a,b)=>Number(b===selected)-Number(a===selected)||Number(major.includes(b))-Number(major.includes(a)));
 for(let i of order){let q=unit(places[i][1],places[i][2],1.016).applyMatrix4(world.matrixWorld);if(q.z<.13)continue;q.project(globeCamera);let x=(q.x+1)*width/2,y=(1-q.y)*height/2;if(x<0||x>width||y<0||y>height)continue;let hit=[x,y,i];projected.push(hit);
 if(i===selected||zoom>1.5||major.includes(i)){let tw=labelCtx.measureText(places[i][0]).width;if(i===selected||!used.some(a=>x<a[0]+a[2]+6&&x+tw+6>a[0]&&Math.abs(y-a[1])<15)){labelCtx.strokeText(places[i][0],x+6,y-6);labelCtx.fillText(places[i][0],x+6,y-6);used.push([x,y,tw]);hit.push(tw);}}
 if(i===selected){labelCtx.beginPath();labelCtx.arc(x,y,10,0,TAU);labelCtx.strokeStyle='#e4bd76';labelCtx.lineWidth=1;labelCtx.stroke();labelCtx.strokeStyle='#08121b';labelCtx.lineWidth=3;}}
 hits=projected;
 if(zoom<2){labelCtx.font='italic 14px Georgia';labelCtx.fillStyle='#d4e0d7aa';labelCtx.textAlign='center';for(const a of [['EAST BLUE',-45,-45],['NORTH BLUE',80,45],['WEST BLUE',235,45],['SOUTH BLUE',100,-45],['PARADISE',85,-14],['NEW WORLD',270,-14]]){let q=p(a[1],a[2]);if(q[2]>.45)labelCtx.fillText(a[0],q[0],q[1]);}labelCtx.textAlign='left';}}
let lastSelected=-1;
function frame(now){resize3();if(!width||!height){requestAnimationFrame(frame);return;}if(selected!==lastSelected){if(local&&local.i!==selected)leaveLocal();if(transition&&transition.i!==selected)transition=null;lastSelected=selected;}descend.disabled=selected<0||!!transition;
 if(transition&&now-transition.start>700){let i=transition.i;transition=null;if(selected===i)openLocal(i);}
 if(local){local.water.material.uniforms.time.value=now*.001;local.target.lerp(local.targetGoal,.085);local.distance+=(local.distanceGoal-local.distance)*.085;let d=local.distance,e=local.elevation,a=local.az;localCamera.position.copy(local.target).add(new T.Vector3(Math.sin(a)*Math.cos(e)*d,Math.sin(e)*d,Math.cos(a)*Math.cos(e)*d));localCamera.lookAt(local.target);renderer.render(local.scene,localCamera);}
 else {let radius=Math.min(width*.46,height*.43)*zoom;globeCamera.left=-width/(2*radius);globeCamera.right=width/(2*radius);globeCamera.top=height/(2*radius);globeCamera.bottom=-height/(2*radius);globeCamera.updateProjectionMatrix();world.rotation.set(lat,lon,0,'XYZ');routeMesh.visible=route;cloudMesh.visible=cloudOn;gridMesh.visible=gridOn;activeMarker.visible=selected>=0;if(selected>=0)activeMarker.position.copy(unit(places[selected][1],places[selected][2],1.018));renderer.render(globeScene,globeCamera);}
 drawLabels();requestAnimationFrame(frame);}
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();document.body.classList.remove('three-active');status.textContent='2D atlas · graphics context lost';document.body.classList.remove('local-exploring');ui.hidden=true;});
renderer.domElement.addEventListener('webglcontextrestored',()=>{document.body.classList.add('three-active');ui.hidden=false;status.textContent=local?'3D island view':'WebGL · 3D globe';if(local){document.body.classList.add('local-exploring');renderer.shadowMap.needsUpdate=true;}});
document.body.classList.add('three-active');status.textContent='WebGL · 3D globe';requestAnimationFrame(frame);
})().catch(e=>{console.error('3D atlas initialization failed',e);document.body.classList.remove('three-active');document.getElementById('explore-controls')?.remove();const s=document.getElementById('engine-status');if(s)s.textContent='2D atlas · 3D initialization failed';});