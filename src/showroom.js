import * as THREE from 'three';

// Keep the paint, normals, lights and glass on the original 3D mesh during a wipe.
export function createShowroom(renderer, galleryScene, custom) {
  const scene = new THREE.Scene();
  scene.environment = galleryScene.environment;
  scene.environmentIntensity = 0.90;
  galleryScene.children.filter(o=>o.isLight).forEach(o=>scene.add(o.clone()));
  const rig = new THREE.Group(), pivot = new THREE.Group();
  pivot.rotation.y=-Math.PI/2;rig.add(pivot);scene.add(rig);
  const camera = new THREE.PerspectiveCamera(24,1,.1,90);
  const atlas=custom.shellDepth;
  const params={
    beforeArt:{value:null},afterArt:{value:null},wipe:{value:1},modelY:{value:0},
    bodyDepth:{value:atlas}
  };
  const paint=new THREE.MeshPhysicalMaterial({
    color:0xffffff,metalness:.14,roughness:.32,clearcoat:.66,clearcoatRoughness:.16,envMapIntensity:.94
  });
  paint.customProgramCacheKey=()=> 'panorama-paint';
  paint.onBeforeCompile=s=>{
    Object.assign(s.uniforms,params);
    s.vertexShader='varying vec3 panelPos;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n panelPos = position;');
    s.fragmentShader=`
      varying vec3 panelPos;
      uniform sampler2D beforeArt, afterArt, bodyDepth;
      uniform float wipe, modelY;
      float shellAt(vec2 origin,vec2 plane,float outwards){
        float first=3.-texture2D(bodyDepth,origin+plane/vec2(10.,5.)).r*6.;
        return 1.-smoothstep(.01,.026,first-outwards);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=panelPos;
      float face=p.x<0.?-1.:1.;
      float cap=p.z<0.?-1.:1.;
      float y=p.y-.8;
      float a=shellAt(vec2(.5+.25*face,.75),vec2(-face*p.z,y),abs(p.x));
      float b=shellAt(vec2(.25),p.zx,y);
      float d=shellAt(vec2(.75+.125*cap,.25),vec2(cap*p.x,y),abs(p.z));
      float mask=max(a,max(b,d));
      float belt=.89+.18*modelY;
      if((p.y>belt+.07 && p.y<belt+.45 && p.z>0. && p.z<.50 && abs(p.x)<.88)
        ||(abs(p.x)<.67 && p.z> -1.15 && p.z<1.42 && p.y>belt-.09)) mask=0.;
      float wheel=min(abs(p.z+1.46),abs(p.z-1.40));
      if(modelY>.5 && abs(p.x)<.858 && p.y<.81 && wheel<.43)mask=0.;
      float h=(p.y-.535-.115*modelY)/(1.06+.1*modelY);
      vec2 side=vec2(.5-face*p.z/(4.74+.06*modelY),.5+h);
      // Fold artwork onto the hood and rear deck, avoiding a mirror seam down the bonnet.
      // From the nose, +Z runs up the bonnet towards the windshield.
      vec2 top=vec2(.5-p.x*.42,.51+(p.z-1.77*cap)*.68);
      float blend=(1.-smoothstep(.59,.90,abs(p.x)))*smoothstep(1.08,1.46,abs(p.z));
      vec3 oldInk=mix(texture2D(beforeArt,side).rgb,texture2D(beforeArt,top).rgb,blend);
      vec3 newInk=mix(texture2D(afterArt,side).rgb,texture2D(afterArt,top).rgb,blend);
      // Give the bumper its own end-cap colour. The artwork stops at the
      // bonnet seam instead of stretching vertically down the grille.
      float bumper=smoothstep(2.03,2.24,abs(p.z)+abs(p.x)*.24)
                    *(1.-smoothstep(.56,.70,p.y-.19*modelY));
      oldInk=mix(oldInk,texture2D(beforeArt,vec2(.05,.94)).rgb,bumper);
      newInk=mix(newInk,texture2D(afterArt,vec2(.05,.94)).rgb,bumper);
      float delta=wipe*5.7-2.85-p.z-.20*y;
      vec3 ink=mix(oldInk,newInk,smoothstep(-.055,.055,delta));
      float light=1.-smoothstep(.0,.055,abs(delta))+.24*exp(-abs(delta)*10.);
      diffuseColor.rgb=mix(vec3(.012),ink,mask);
      totalEmissiveRadiance+=mask*vec3(.68,.9,1.)*light*1.85;
    `);
  };
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=512;shadowCanvas.height=256;
  const ctx=shadowCanvas.getContext('2d');ctx.filter='blur(15px)';
  ctx.fillStyle='#0008';ctx.beginPath();ctx.roundRect(63,49,386,158,72);ctx.fill();
  ctx.filter='blur(4px)';
  for(const x of [139,373])for(const y of [58,198]){
    ctx.beginPath();ctx.ellipse(x,y,28,13,0,0,Math.PI*2);ctx.fillStyle='#080b11';ctx.fill();
  }
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(6.1,2.98),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(shadowCanvas),depthWrite:false,transparent:true,side:THREE.DoubleSide,toneMapped:false
  }));
  shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-1;rig.add(shadow);
  let activePaint=paint, enabled=false,start=-1;
  const panels=[];
  function usePaint(material){
    activePaint=material;
    for(const mesh of panels)mesh.material=material;
  }
  function mount(template){
    pivot.clear();panels.length=0;
    const clone=template.root.clone(true);clone.position.copy(template.center).negate();
    clone.traverse(o=>{if(o.material?.name==='exterior_paint')panels.push(o)});
    pivot.add(clone);usePaint(activePaint);
    params.modelY.value=Number(template.id==='model-y');
    shadow.position.y=template.bottomOffsetY+.005;
  }
  const white=new THREE.DataTexture(new Uint8Array([240,240,240,255]),1,1);white.needsUpdate=true;
  function setArtwork(canvas,animate=true,fromWhite=false){
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    const {beforeArt,afterArt,wipe}=params;
    if(beforeArt.value && beforeArt.value!==white)beforeArt.value.dispose();
    if(fromWhite)afterArt.value?.dispose();
    beforeArt.value=fromWhite ? white : (afterArt.value||white);
    afterArt.value=map;
    start=animate?performance.now():-1;wipe.value=animate?0:1;
  }
  function pose(now,yaw,pitch,zoom){
    const t=start<0?1:Math.min(1,Math.max(0,(now-start)/1230));
    params.wipe.value=t*t*(3-2*t);
    const arc=Math.sin(t*Math.PI);
    const {clientWidth:w,clientHeight:h}=renderer.domElement;
    const width=Math.max(w<680?5.5:6.38, (w/h)*4.65);
    render(w/h,yaw+arc*.19,pitch-arc*.047,width/(zoom*(1+.05*arc)));
    return t<1;
  }
  function render(aspect,yaw,pitch,width) {
    rig.rotation.set(pitch,yaw,0);
    camera.aspect=aspect;camera.updateProjectionMatrix();
    camera.position.z=-width/(aspect*2*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5)));
    camera.lookAt(0,0,0);
    renderer.setClearColor(0,0);
    renderer.render(scene,camera);
  }
  // Render independently of screen resolution, drawer position and visible UI.
  function capture(opts) {
    const {w,h,yaw=.42,pitch=-.18,width=5.94,material=paint,phase=1}=opts;
    const prevSize=renderer.getSize(new THREE.Vector2()), prevDpr=renderer.getPixelRatio();
    const progress=params.wipe.value;
    const out=document.createElement('canvas');out.width=w;out.height=h;
    try {
      usePaint(material);params.wipe.value=phase;
      renderer.setDrawingBufferSize(w,h,1);
      render(w/h,yaw,pitch,width);
      out.getContext('2d').drawImage(renderer.domElement,0,0);
    } finally {
      renderer.setDrawingBufferSize(prevSize.x,prevSize.y,prevDpr);
      usePaint(paint);params.wipe.value=progress;
    }
    return out;
  }
  return {mount,pose,setArtwork,capture,get enabled(){return enabled},set enabled(v){enabled=v}};
}
