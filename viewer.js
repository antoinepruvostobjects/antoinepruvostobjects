/* Visionneuse 3D des pages ANI et HYPAR : chargée seulement quand une page en a besoin */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { HorizontalBlurShader } from "three/addons/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/addons/shaders/VerticalBlurShader.js";

/* Visionneuse 3D d'ANI : tabouret posé au sol, que l'on fait tourner à la souris ou au doigt */
window.__mountViewer = function (o) {
  var host = o.el, colors = o.colors || [{ light: "#ffffff", dark: "#ffffff" }], ro, io, raf = 0, alive = true, visible = true, disposed = false;
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var cv = renderer.domElement; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", o.label || "Tabouret ANI en 3D, à faire tourner");
  host.insertBefore(cv, host.firstChild);

  var scene = new THREE.Scene(); 
  var pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6;
  var camera = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
  var target = new THREE.Vector3(0, 0.21, 0);
  camera.position.set(-0.56, 0.44, 1.42); camera.lookAt(target);

  var controls = new OrbitControls(camera, cv);
  controls.target.copy(target); controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enableZoom = false; controls.minDistance = 2.0; controls.maxDistance = 2.0; controls.minPolarAngle = 0.55; controls.maxPolarAngle = 1.5;
  controls.autoRotate = true; controls.autoRotateSpeed = 1.1; controls.rotateSpeed = 0.7;
  cv.style.touchAction = "pan-y";
  var resumeT = 0;
  controls.addEventListener("start", function () { clearTimeout(resumeT); controls.autoRotate = false; if (o.onMove) o.onMove(); });
  controls.addEventListener("end", function () { clearTimeout(resumeT); resumeT = setTimeout(function () { controls.autoRotate = true; }, 1200); });

  /* bois teinté : veinage procédural, deux teintes pilotées par des uniformes */
  var uLight = { value: new THREE.Color(colors[0].light) }, uDark = { value: new THREE.Color(colors[0].dark) };
  var woodMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0 });
  woodMat.onBeforeCompile = function (sh) {
    sh.uniforms.uLight = uLight; sh.uniforms.uDark = uDark;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;\nuniform vec3 uLight;\nuniform vec3 uDark;\n" +
      "float h31(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\n" +
      "float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}\n")
      .replace("#include <color_fragment>", "#include <color_fragment>\n{\n vec3 p=vOP*1000.0;\n" +
        " float warp=vn(vec3(p.x*.02,p.y*.008,p.z*.02))*1.8+vn(vec3(p.x*.1,p.y*.03,p.z*.1))*.35;\n" +
        " float rings=sin((p.x*.9+p.z*.9)*.22+warp*6.0);\n" +
        " float g=smoothstep(-.2,1.,rings)*.55+vn(vec3(p.x*.9,p.y*.06,p.z*.9))*.45;\n" +
        " float pores=vn(vec3(p.x*2.4,p.y*.22,p.z*2.4));\n" +
        " vec3 c=mix(uLight,uDark,clamp(g*.6+pores*.1,0.,1.));\n c*=1.0-.04*smoothstep(.65,1.,pores);\n diffuseColor.rgb=c;\n}");
  };
  var alu = new THREE.MeshStandardMaterial({ color: 0xdfe1e3, roughness: 0.42, metalness: 1, envMapIntensity: 1.5 });
  var inox = new THREE.MeshStandardMaterial({ color: 0xc2c5c8, roughness: 0.3, metalness: 1, envMapIntensity: 1.6 });

  var ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  var dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(-0.7, 1.8, 0.9); dl.castShadow = true;
  dl.shadow.mapSize.set(2048, 2048); dl.shadow.radius = 8; dl.shadow.bias = -0.0003; dl.shadow.normalBias = 0.003;
  Object.assign(dl.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.2, far: 5 }); scene.add(dl);
  var hemiV = new THREE.HemisphereLight(0xffffff, 0xdddddd, 0.35); scene.add(hemiV);
  /* nuit : la lumière chaude de l'Arco tombe d'en haut, le reste est sombre */
  var DAY = { dc: dl.color.clone(), di: dl.intensity, dp: dl.position.clone(), hc: hemiV.color.clone(), hg: hemiV.groundColor.clone(), hi: hemiV.intensity, go: ground.material.opacity };
  var NGT = { dc: new THREE.Color(0xffd2a0), di: 2.6, dp: new THREE.Vector3(-0.35, 2.2, 0.45), hc: new THREE.Color(0x8796b8), hg: new THREE.Color(0x16171a), hi: 0.12, go: 0.38 };
  var nightK = o.night ? 1 : 0, nightT0 = 0, envMats = [];
  function setNightK(k) {
    dl.color.copy(DAY.dc).lerp(NGT.dc, k); dl.intensity = DAY.di + (NGT.di - DAY.di) * k; dl.position.copy(DAY.dp).lerp(NGT.dp, k);
    hemiV.color.copy(DAY.hc).lerp(NGT.hc, k); hemiV.groundColor.copy(DAY.hg).lerp(NGT.hg, k); hemiV.intensity = DAY.hi + (NGT.hi - DAY.hi) * k;
    ground.material.opacity = DAY.go + (NGT.go - DAY.go) * k;
    envMats.forEach(function (m) { m.envMapIntensity = m.userData.envDay * (1 - 0.82 * k); });
  }
  setNightK(nightK);

  function onModel(gltf) {
    if (disposed) return;
    gltf.scene.traverse(function (n) {
      if (!n.isMesh) return;
      var nm = (n.name + " " + (n.parent ? n.parent.name : "")).toLowerCase();
      n.material = /ball/.test(nm) ? alu : /screw/.test(nm) ? inox : woodMat;
      n.castShadow = true; n.receiveShadow = true;
    });
    gltf.scene.traverse(function (n) { if (n.isMesh && n.material && n.material.envMapIntensity !== undefined && n.material.userData.envDay === undefined) { n.material.userData.envDay = n.material.envMapIntensity; envMats.push(n.material); } });
    setNightK(nightK);
    scene.add(gltf.scene); modelRoot = gltf.scene;
    setColorNow(o.start || 0); resize(); if (o.fly) startFly(); draw(); if (o.onReady) o.onReady();
  }
  /* Arrivée depuis l'espace 3D : le tabouret part de la place et de l'angle de vue qu'il avait dans l'espace,
     puis rejoint sa place sur la fiche en pivotant, avant de tourner sur lui-même */
  var modelRoot = null, flyS = null;
  function lerpA(a, b, e) { return a + (b - a) * e; }
  function setFlyCam(e) {
    var sp = new THREE.Spherical(flyS.a.radius, lerpA(flyS.a.phi, flyS.b.phi, e), lerpA(flyS.a.theta, flyS.b.theta, e));
    camera.position.setFromSpherical(sp).add(target); camera.lookAt(target); camera.updateMatrixWorld();
  }
  function applyFly(e) { var k = 1 - e; host.style.transform = "translate(" + (flyS.tx * k) + "px," + (flyS.ty * k) + "px) scale(" + (flyS.s + (1 - flyS.s) * e) + ")"; }
  function startFly() {
    var f = o.fly; if (!f || !f.rect || !modelRoot) return;
    var r = controls.minDistance, b = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target)); b.radius = r;
    var a = new THREE.Spherical(r, f.polar, -f.yaw), d = a.theta - b.theta; a.theta = b.theta + Math.atan2(Math.sin(d), Math.cos(d));
    controls.autoRotate = false; controls.enabled = false;
    flyS = { a: a, b: b, t0: performance.now(), dur: 1400 * (window.__flySlow || 1) };
    setFlyCam(0);
    var w = host.clientWidth, h = host.clientHeight, er = host.getBoundingClientRect(), box = new THREE.Box3().setFromObject(modelRoot);
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (var i = 0; i < 8; i++) {
      var v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      var px = (v.x + 1) / 2 * w, py = (1 - v.y) / 2 * h; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    var pad = 6, rw = f.rect.w - 2 * pad, rh = f.rect.h - 2 * pad;
    flyS.s = Math.sqrt(Math.max(1, rw * rh) / Math.max(1, (x1 - x0) * (y1 - y0)));
    flyS.tx = f.rect.x + f.rect.w / 2 - er.left - flyS.s * (x0 + x1) / 2;
    flyS.ty = f.rect.y + f.rect.h / 2 - er.top - flyS.s * (y0 + y1) / 2;
    host.style.transformOrigin = "0 0"; host.style.willChange = "transform"; applyFly(0);
    var g = document.querySelector(".flyghost");
    if (g) requestAnimationFrame(function () { requestAnimationFrame(function () { g.style.opacity = "0"; setTimeout(function () { g.remove(); }, 300); }); });
  }
  function parseB64(b64) {
    var bin = atob(b64), len = bin.length, buf = new Uint8Array(len);
    for (var k = 0; k < len; k++) buf[k] = bin.charCodeAt(k);
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf.buffer, "", onModel, function () {});
  }
  /* Pièce en fibre de verre et époxy : tissu de verre plaqué sur la forme (projection sur trois axes), vernis brillant par-dessus */
  function fibreMaterial() {
    var tex = new THREE.TextureLoader().load(o.fibre, function () { draw(); });
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.anisotropy = 8;
    var m = new THREE.MeshPhysicalMaterial({ color: 0xf6f5f1, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.25, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5 });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uFib = { value: tex }; sh.uniforms.uTile = { value: 0.045 };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;\nvarying vec3 vON;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;vON=normal;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;\nvarying vec3 vON;\nuniform sampler2D uFib;\nuniform float uTile;\nfloat fibL;")
        .replace("#include <map_fragment>", "#include <map_fragment>\n{\n vec3 bw=pow(abs(normalize(vON)),vec3(4.0)); bw/=(bw.x+bw.y+bw.z);\n vec3 q=vOP/uTile;\n" +
          " vec3 t=texture2D(uFib,q.yz).rgb*bw.x+texture2D(uFib,q.xz).rgb*bw.y+texture2D(uFib,q.xy).rgb*bw.z;\n" +
          " fibL=dot(t,vec3(.333));\n diffuseColor.rgb*=mix(vec3(fibL*0.0+0.9),t*1.12,0.85);\n}")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor*=mix(1.25,0.7,clamp(fibL*1.6-0.6,0.,1.));");
    };
    return m;
  }
  /* Ombre de contact : la pièce vue d'en dessous, sa hauteur au-dessus du sol devient une ombre floutée.
     Plus la surface est proche du sol, plus l'ombre est dense et nette : elle naît au bord de l'objet. */
  function contactShadow(r) {
    var W = r * 3.2, H = r * 3.2, CH = r * 0.55;
    var rt = new THREE.WebGLRenderTarget(1024, 1024), rtb = new THREE.WebGLRenderTarget(1024, 1024);
    rt.texture.generateMipmaps = false; rtb.texture.generateMipmaps = false;
    var pg = new THREE.PlaneGeometry(W, H).rotateX(Math.PI / 2);
    var plane = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: rt.texture, opacity: 0.5, transparent: true, depthWrite: false }));
    plane.renderOrder = 1; plane.scale.y = -1; plane.position.y = 0.0002;
    var blurPlane = new THREE.Mesh(pg); blurPlane.visible = false;
    var grp = new THREE.Group(); grp.add(plane); grp.add(blurPlane);
    var cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0, CH); cam.rotation.x = Math.PI / 2; grp.add(cam);
    scene.add(grp);
    var dm = new THREE.MeshDepthMaterial();
    dm.userData.darkness = { value: 1.1 };
    dm.onBeforeCompile = function (sh) {
      sh.uniforms.darkness = dm.userData.darkness;
      sh.fragmentShader = "uniform float darkness;\n" + sh.fragmentShader.replace("gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );",
        "float a = pow(1.0 - fragCoordZ, 2.2) * darkness; gl_FragColor = vec4( vec3( 0.0 ), a );");
    };
    dm.depthTest = false; dm.depthWrite = false;
    var hb = new THREE.ShaderMaterial(HorizontalBlurShader), vb = new THREE.ShaderMaterial(VerticalBlurShader);
    hb.depthTest = false; vb.depthTest = false;
    function blur(a) {
      blurPlane.visible = true;
      blurPlane.material = hb; hb.uniforms.tDiffuse.value = rt.texture; hb.uniforms.h.value = a / 256;
      renderer.setRenderTarget(rtb); renderer.render(blurPlane, cam);
      blurPlane.material = vb; vb.uniforms.tDiffuse.value = rtb.texture; vb.uniforms.v.value = a / 256;
      renderer.setRenderTarget(rt); renderer.render(blurPlane, cam);
      blurPlane.visible = false;
    }
    var gv = ground.visible; ground.visible = false; plane.visible = false;
    var cc = new THREE.Color(); renderer.getClearColor(cc); var ca = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    scene.overrideMaterial = dm;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    scene.overrideMaterial = null;
    blur(1.6); blur(0.6);
    renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    ground.visible = gv; plane.visible = true;
  }
  function onSTL(buf) {
    if (disposed) return;
    var g = new STLLoader().parse(buf);
    g.deleteAttribute("normal"); g = mergeVertices(g, 1e-3); g.computeVertexNormals();
    g.rotateX(-Math.PI / 2); g.scale(0.001, 0.001, 0.001); g.computeBoundingBox();
    var b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    g.computeBoundingSphere();
    var mesh = new THREE.Mesh(g, fibreMaterial()); mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh);
    var r = g.boundingSphere.radius, k = r / 0.27;
    target.set(0, g.boundingSphere.center.y, 0); controls.target.copy(target);
    camera.position.set(-0.56 * k, 0.44 * k + target.y, 1.42 * k); camera.near = 0.01; camera.updateProjectionMatrix();
    controls.minDistance = controls.maxDistance = r * 6.8;
    /* Ombre portée : lumière haute, ombre nette au contact, sans décalage qui la détache de la pièce */
    dl.position.set(-0.35 * r * 8, 2.4 * r * 8, 0.55 * r * 8);
    dl.shadow.bias = -0.00004; dl.shadow.normalBias = 0.0002; dl.shadow.mapSize.set(2048, 2048);
    if (dl.shadow.map) { dl.shadow.map.dispose(); dl.shadow.map = null; }
    Object.assign(dl.shadow.camera, { left: -r * 1.4, right: r * 1.4, top: r * 1.4, bottom: -r * 1.4, near: 0.01, far: r * 40 }); dl.shadow.camera.updateProjectionMatrix();
    ground.material.opacity = 0.055;
    contactShadow(r);
    resize(); draw(); if (o.onReady) o.onReady();
  }
  window.__GLB = window.__GLB || {};
  if (o.stl) {
    window.__STL = window.__STL || {};
    var fromB64 = function () { var bin = atob(window.__STL[o.name]), u = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); onSTL(u.buffer); };
    if (window.__STL[o.name]) fromB64();
    else { var ss = document.createElement("script"); ss.src = o.stl; ss.onload = function () { if (window.__STL[o.name]) fromB64(); }; document.head.appendChild(ss); }
  } else if (/\.glb$/.test(o.model)) {
    /* modèle .glb (le même fichier que l'espace 3D d'accueil, déjà en cache si on vient de là) */
    fetch(o.model).then(function (r) { return r.arrayBuffer(); }).then(function (buf) { if (!disposed) new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, "", onModel, function () {}); }).catch(function () {});
  } else if (window.__GLB[o.name]) parseB64(window.__GLB[o.name]);
  else {
    var sc = document.createElement("script"); sc.src = o.model;
    sc.onload = function () { if (window.__GLB[o.name]) parseB64(window.__GLB[o.name]); };
    document.head.appendChild(sc);
  }

  var tw = 0, from = [new THREE.Color(), new THREE.Color()], to = [new THREE.Color(), new THREE.Color()], tstart = 0;
  function setColorNow(i) { uLight.value.set(colors[i].light); uDark.value.set(colors[i].dark); }
  function setColor(i) {
    from[0].copy(uLight.value); from[1].copy(uDark.value); to[0].set(colors[i].light); to[1].set(colors[i].dark);
    tstart = performance.now(); tw = 1;
  }
  function resize() {
    var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    var sh = (o.shiftEl && window.innerWidth > 800) ? (o.shiftEl.offsetWidth + parseFloat(getComputedStyle(o.shiftEl).marginRight || 0)) / 2 : 0;
    if (sh) camera.setViewOffset(w, h, sh, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function draw() {
    if (tw) {
      var t = Math.min(1, (performance.now() - tstart) / 450), e = t * t * (3 - 2 * t);
      uLight.value.copy(from[0]).lerp(to[0], e); uDark.value.copy(from[1]).lerp(to[1], e); if (t >= 1) tw = 0;
    }
    if (flyS) {
      var t = Math.min(1, (performance.now() - flyS.t0) / flyS.dur), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      setFlyCam(e); applyFly(e); renderer.render(scene, camera);
      if (t >= 1) {
        flyS = null; host.style.transform = ""; host.style.willChange = "";
        controls.enabled = true; controls.update(); controls.autoRotate = true;
        if (o.onLanded) o.onLanded();
        if (nightK > 0) nightT0 = performance.now();
      }
      return;
    }
    if (nightK > 0 && nightT0) { var nk = Math.max(0, 1 - (performance.now() - nightT0) / 900); nightK = nk; setNightK(nk * nk); if (!nk) nightT0 = 0; }
    controls.update(); renderer.render(scene, camera);
  }
  function loop() {
    raf = 0;
    if (disposed) return;
    if (!host.isConnected) { dispose(); return; }
    var hr = host.getBoundingClientRect(); visible = hr.bottom > 0 && hr.top < window.innerHeight && hr.width > 0;   // dessiné seulement s'il est à l'écran
    if (visible || flyS) draw();
    raf = requestAnimationFrame(loop);
  }
  if ("ResizeObserver" in window) { ro = new ResizeObserver(resize); ro.observe(host); } else window.addEventListener("resize", resize);
  resize(); raf = requestAnimationFrame(loop);
  function dispose() {
    disposed = true; if (raf) cancelAnimationFrame(raf);
    if (ro) ro.disconnect(); if (io) io.disconnect();
    controls.dispose(); renderer.dispose();
  }
  return { setColor: setColor, dispose: dispose };
};

