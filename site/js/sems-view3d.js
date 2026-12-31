/* SEMS 3D view, standalone: draws the parts list from SEMSModel3D.build with three.js inside any element, on any page.
   The geometry is the SEMS engine's own (sems-engine.js buildSitePlan, sems-structural.js, sems-model3d.js); this file only draws it.
   It adds what a host with a real site needs and the configurator's own view does not have:
     several blocks, each with its own place on the site and its own compass direction; a top view with north up; updating in place.

   Use
     const eng  = await SEMSView3D.loadEngine('/js/');                       // the SEMS engine, kept apart from the host page's names
     const m    = SEMSView3D.rowModel(eng, { panelLengthIn, panelWidthIn, tiltDeg, clearanceIn, sections: ['8', '10'], struct: {...} });
     const view = SEMSView3D.create(element, { THREE });
     view.set([{ model: m, xIn: 0, zIn: 0, azimuthDeg: 180, label: 'Row 1' }]);
     view.view('top');  view.view('3d');  view.resize();  view.dispose();
     view.sun({ azimuthDeg, elevationDeg });                                   // light and shadows from where the host says the sun is; view.sun(null) = default
     view.ground({ image, widthIn, depthIn, xIn, zIn, credit });               // a north-up photo of the site laid on the ground; view.ground(null) = lawn
     SEMSView3D.webMapTile(latDeg, extentM)                                    // zoom and ground size of a square web-map picture that covers extentM

   Coordinates, inches: +X east, +Y up, +Z south. Azimuth is the compass direction the modules face: 180 = south, 270 = west.
   Structural sizes shown come from the structural module, whose code values are not yet verified: the picture is PRELIMINARY. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(root);
  else root.SEMSView3D = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const IN_PER_M = 39.3700787;
  const ENGINE_FILES = ['sems-engine.js', 'sems-structural.js', 'sems-model3d.js'];

  /* Turn about the vertical for a block whose modules face azimuthDeg. The engine draws an array facing south. */
  function yaw(azimuthDeg) { const a = Number(azimuthDeg); return (180 - (isFinite(a) ? a : 180)) * Math.PI / 180; }

  /* A square, north-up picture from a web map (Web Mercator, 256 px tiles) centred at latDeg: the deepest zoom, up to maxZoom, at
     which px pixels still cover extentM metres, and the ground size that picture then has. The host fetches the picture; SEMS does not. */
  function webMapTile(latDeg, extentM, o) {
    const px = (o && o.px) || 640, maxZ = (o && o.maxZoom) || 20, minZ = (o && o.minZoom) || 14, mpp = z => 156543.03392 * Math.cos(latDeg * Math.PI / 180) / Math.pow(2, z);
    let z = maxZ; while (z > minZ && mpp(z) * px < extentM) z--;
    return { zoom: z, metresPerPixel: mpp(z), sizeM: mpp(z) * px, sizeIn: mpp(z) * px * IN_PER_M };
  }

  /* Where a point sits from an origin, inches east (x) and south (z). Flat-earth, good over a site. */
  function place(origin, pt) {
    const cl = Math.cos(origin.lat * Math.PI / 180);
    return { xIn: (pt.lng - origin.lng) * 111320 * cl * IN_PER_M, zIn: -(pt.lat - origin.lat) * 110540 * IN_PER_M };
  }

  /* The SEMS engine files declare page-level names (PANELS, RAIL_SPECS …) that a host page may already use.
     They are loaded in a hidden frame of their own, so nothing of theirs lands in the host page. */
  function loadEngine(base) {
    if (typeof document === 'undefined') return Promise.reject(new Error('loadEngine needs a page'));
    if (root.SEMSModel3D && typeof root.buildSitePlan === 'function') return Promise.resolve({ buildSitePlan: root.buildSitePlan, SEMSStruct: root.SEMSStruct || null, SEMSModel3D: root.SEMSModel3D });
    if (loadEngine._p) return loadEngine._p;
    const b = (base || '').replace(/\/?$/, '/');
    loadEngine._p = new Promise((resolve, reject) => {
      const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden';
      f.onload = () => { const w = f.contentWindow, d = f.contentDocument; let i = 0;
        const next = () => { if (i >= ENGINE_FILES.length) { return w.SEMSModel3D && typeof w.buildSitePlan === 'function' ? resolve({ buildSitePlan: w.buildSitePlan, SEMSStruct: w.SEMSStruct || null, SEMSModel3D: w.SEMSModel3D, frame: f }) : reject(new Error('SEMS engine did not load')); }
          const s = d.createElement('script'); s.src = new URL(b + ENGINE_FILES[i++], document.baseURI).href; s.onload = next; s.onerror = () => reject(new Error('could not load ' + s.src)); d.head.appendChild(s); };
        next(); };
      f.srcdoc = '<!doctype html><html><head></head><body></body></html>'; document.body.appendChild(f);
    });
    loadEngine._p.catch(() => { loadEngine._p = null; });
    return loadEngine._p;
  }

  /* One row of SEMS frames as the engine lays it out. spec:
       panelLengthIn, panelWidthIn, tiltDeg, clearanceIn, moduleGapIn (between the two modules up the slope), sectionGapIn,
       sections: ['8' | '10', …], hemisphere, struct: input for SEMSStruct.design or null (then no foundations are drawn). */
  function rowModel(eng, spec) {
    const n = (v, d) => { const x = Number(v); return isFinite(x) ? x : d; };
    const state = { panelLength: n(spec.panelLengthIn, 74.8), panelWidth: n(spec.panelWidthIn, 41.3), tiltAngle: n(spec.tiltDeg, 25), groundClearance: n(spec.clearanceIn, 24),
      rowSpacing: n(spec.moduleGapIn, 6), sectionSpacing: n(spec.sectionGapIn, 6), layoutRowGap: 300 };
    const types = (spec.sections || []).map(t => (String(t).indexOf('10') >= 0 ? '10' : '8'));
    const layout = [{ rowId: 1, sections: types.map((t, i) => ({ id: i + 1, type: t })) }];
    const plan = eng.buildSitePlan(state, layout);
    let struct = null, structError = null;
    if (spec.struct && eng.SEMSStruct && eng.SEMSStruct.design) {
      try { struct = eng.SEMSStruct.design(Object.assign({ panelLength: state.panelLength, panelWidth: state.panelWidth, tiltAngle: state.tiltAngle, groundClearance: state.groundClearance, rowSpacing: state.rowSpacing, sectionType: types.indexOf('10') >= 0 ? '10' : '8' }, spec.struct)); }
      catch (e) { structError = String(e && e.message || e); }
    }
    const m = eng.SEMSModel3D.build({ state: state, plan: plan, struct: struct }, { hemisphere: spec.hemisphere === 'south' ? 'south' : 'north' });
    m.plan = plan; m.struct = struct; m.structError = structError; m.describe = eng.SEMSModel3D.describe; m.corners = eng.SEMSModel3D.corners;
    return m;
  }

  function create(el, opts) {
    const THREE = (opts && opts.THREE) || root.THREE;
    if (!THREE) throw new Error('SEMSView3D.create needs three.js');
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe6f7); scene.fog = new THREE.Fog(0xcfe6f7, 4000, 60000);
    const camera = new THREE.PerspectiveCamera(45, 1, 5, 400000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none'; renderer.domElement.setAttribute('data-sems-view3d', '1');
    el.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0x8fa6bd, 0.75); scene.add(ambient);
    let sunAt = null;                           /* { azimuthDeg, elevationDeg } from the host, or null for the standing afternoon light */
    const sun = new THREE.DirectionalLight(0xfff2d4, 1.05); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun); scene.add(sun.target);

    /* Ground: one flat lawn. No terrain: the engine has none. */
    const gc = document.createElement('canvas'); gc.width = gc.height = 128; const g2 = gc.getContext('2d'); g2.fillStyle = '#7f9f62'; g2.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { g2.fillStyle = ['#89a96b', '#76965a', '#839f66', '#6f9055'][i % 4]; g2.fillRect((i * 53) % 128, (i * 97) % 128, 2, 2); }
    const gt = new THREE.CanvasTexture(gc); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(400, 400);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200000, 200000), new THREE.MeshStandardMaterial({ map: gt, roughness: 1, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    /* North arrow lying on the ground beside the array */
    const north = new THREE.Group(); scene.add(north);
    { const sh = new THREE.Shape(); sh.moveTo(0, 60); sh.lineTo(26, -30); sh.lineTo(0, -12); sh.lineTo(-26, -30); sh.closePath();
      const a = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); a.rotation.x = -Math.PI / 2; a.position.y = 1; north.add(a);
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = 'bold 48px Arial, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', 32, 34);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, fog: false })); s.scale.set(60, 60, 1); s.position.set(0, 30, -90); north.add(s); }

    const mats = {
      panel: new THREE.MeshStandardMaterial({ color: 0x1B3A5C, metalness: 0.3, roughness: 0.4 }), edge: new THREE.LineBasicMaterial({ color: 0x5BBCE4 }),
      rail: new THREE.MeshStandardMaterial({ color: 0xD3D9E0, metalness: 0.15, roughness: 0.5 }), post: new THREE.MeshStandardMaterial({ color: 0xAEB5BF, metalness: 0.15, roughness: 0.6 }),
      brace: new THREE.MeshStandardMaterial({ color: 0x8E97A6, metalness: 0.15, roughness: 0.6 }), journal: new THREE.MeshStandardMaterial({ color: 0x5B6472, metalness: 0.15, roughness: 0.6 }),
      concrete: new THREE.MeshStandardMaterial({ color: 0xC9C8C2, metalness: 0, roughness: 1 }) };
    const unitBox = new THREE.BoxGeometry(1, 1, 1), unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 24), dummy = new THREE.Object3D();
    const arrays = new THREE.Group(); scene.add(arrays);
    const pickMark = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xFFD60A, depthTest: false, transparent: true, fog: false })); pickMark.renderOrder = 20; pickMark.frustumCulled = false; pickMark.visible = false;
    let pickables = [], blocks = [], dirty = true, raf = 0, dead = false, firstSet = true;
    let box = { cx: 0, cz: 0, r: 400, h: 100 };
    const cam = { theta: 0.65, phi: 1.08, dist: 1200, tx: 0, ty: 40, tz: 0, mode: '3d' };
    let insetLeft = 0;                          /* pixels at the left covered by the host page (a tools panel): the array is centred in what is left */

    /* Overlays inside the element: a note line and a card for the part that was tapped */
    const css = 'position:absolute;font:12px/1.35 system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#0f172a;background:rgba(255,255,255,.92);border-radius:8px;box-shadow:0 1px 6px rgba(0,0,0,.18);pointer-events:none;';
    const noteEl = document.createElement('div'); noteEl.style.cssText = css + 'left:10px;right:10px;bottom:10px;padding:6px 10px;max-width:760px'; noteEl.setAttribute('data-sems-note', '1'); el.appendChild(noteEl);
    const cardEl = document.createElement('div'); cardEl.style.cssText = css + 'right:10px;bottom:52px;padding:8px 12px;max-width:300px;display:none'; cardEl.setAttribute('data-sems-card', '1'); el.appendChild(cardEl);
    let hostNote = '';
    let photo = null, photoCredit = '', photoSeq = 0;
    function setNote() { noteEl.textContent = 'PRELIMINARY: SEMS racking drawn from the design. Structural sizes are not verified; human engineer review required. ' + hostNote + (photo ? ' The ground is a flat photo: no terrain, and the photo is not survey-accurate.' + (photoCredit ? ' ' + photoCredit : '') : ''); }
    function dropPhoto() { if (!photo) return; scene.remove(photo); if (photo.material.map) photo.material.map.dispose(); photo.material.dispose(); photo.geometry.dispose(); photo = null; photoCredit = ''; }

    function instanced(items, geom, mat, parent) {
      if (!items.length) return;
      const mesh = new THREE.InstancedMesh(geom, mat, items.length);
      items.forEach((it, i) => { dummy.position.set(it.pos[0], it.pos[1], it.pos[2]); dummy.rotation.set(it.rotX || 0, 0, 0); dummy.scale.set(it.size[0], it.size[1], it.size[2]); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
      mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.parts = items.map(it => it.part);
      parent.add(mesh); pickables.push(mesh);
    }
    function clearArrays() {
      pickables = []; pickMark.visible = false; if (pickMark.parent) pickMark.parent.remove(pickMark);
      for (let i = arrays.children.length - 1; i >= 0; i--) { const g = arrays.children[i]; arrays.remove(g); g.traverse(o => { if (o.geometry && o.geometry !== unitBox && o.geometry !== unitCyl) o.geometry.dispose(); if (o.isInstancedMesh && o.dispose) o.dispose(); }); }
    }
    function addBlock(b, index) {
      const m = b.model, grp = new THREE.Group(); grp.position.set(b.xIn || 0, 0, b.zIn || 0); grp.rotation.y = yaw(b.azimuthDeg); grp.userData = { block: b, index: index }; arrays.add(grp);
      const by = k => m.parts.filter(p => (k instanceof RegExp ? k.test(p.key) : p.key === k)), self = p => ({ pos: p.pos, size: p.size, rotX: p.rotX, part: p });
      const off = b.off || null, mods = by('modules').filter((p, i) => !(off && off[i]));
      const shrink = p => ({ pos: p.pos, size: [p.size[0] * 0.97, 1.2, p.size[2] * 0.985], rotX: p.rotX, part: p });
      instanced(mods.map(shrink), unitBox, mats.panel, grp);
      if (m.corners && mods.length) { const pos = new Float32Array(mods.length * 72); let e = 0;
        mods.forEach(p => { const c = m.corners(shrink(p)); for (let i = 0; i < 8; i++) [1, 2, 4].forEach(bit => { if (!(i & bit)) { pos.set(c[i], e); pos.set(c[i | bit], e + 3); e += 6; } }); });
        const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const ln = new THREE.LineSegments(ge, mats.edge); ln.frustumCulled = false; grp.add(ln); }
      instanced(by(/Rail/).map(self), unitBox, mats.rail, grp);
      const posts = by('post'), tf = 0.45, tw = 0.4, beams = [];
      posts.filter(p => p.kind === 'ibeam').forEach(p => { const bf = p.size[0], len = p.size[1], d = p.size[2];
        beams.push({ pos: [p.pos[0], p.pos[1], p.pos[2] - (d - tf) / 2], size: [bf, len, tf], rotX: 0, part: p }); beams.push({ pos: [p.pos[0], p.pos[1], p.pos[2] + (d - tf) / 2], size: [bf, len, tf], rotX: 0, part: p }); beams.push({ pos: p.pos, size: [tw, len, d - 2 * tf], rotX: 0, part: p }); });
      instanced(beams, unitBox, mats.post, grp); instanced(posts.filter(p => p.kind === 'cyl').map(self), unitCyl, mats.post, grp);
      instanced(by('journalKit').map(self), unitBox, mats.journal, grp); instanced(by('diagBrace').concat(by('diagBraceMount')).map(self), unitBox, mats.brace, grp);
      const fnd = by('foundation');
      instanced(fnd.filter(p => p.kind === 'box').map(self), unitBox, mats.concrete, grp);
      instanced(fnd.filter(p => p.kind === 'cyl' && p.foundation === 'concrete-pier').map(self), unitCyl, mats.concrete, grp);
      instanced(fnd.filter(p => p.kind === 'cyl' && p.foundation !== 'concrete-pier').map(self), unitCyl, mats.post, grp);
      return mods.length;
    }
    function measure() {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, h = 60;
      blocks.forEach(b => { const e = b.model.extent || {}, hw = (e.widthIn || 0) / 2, hd = (e.depthIn || 0) / 2, a = yaw(b.azimuthDeg), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), rx = hw * c + hd * s, rz = hw * s + hd * c;
        x0 = Math.min(x0, (b.xIn || 0) - rx); x1 = Math.max(x1, (b.xIn || 0) + rx); z0 = Math.min(z0, (b.zIn || 0) - rz); z1 = Math.max(z1, (b.zIn || 0) + rz); h = Math.max(h, e.heightIn || 0); });
      if (!isFinite(x0)) { x0 = z0 = -200; x1 = z1 = 200; }
      box = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, r: Math.max(150, 0.5 * Math.hypot(x1 - x0, z1 - z0)), h: h, x0: x0, x1: x1, z0: z0, z1: z1 };
      const sd = Math.max(2500, box.r * 2.4); sun.target.position.set(box.cx, 0, box.cz); let reach = 0;
      if (sunAt) { const el = sunAt.elevationDeg * Math.PI / 180, az = sunAt.azimuthDeg * Math.PI / 180, up = sunAt.elevationDeg > 0.5, ce = Math.cos(el), k = Math.max(0, Math.sin(el));
        sun.position.set(box.cx + sd * ce * Math.sin(az), Math.max(1, sd * Math.sin(el)), box.cz - sd * ce * Math.cos(az));      /* north is -Z */
        sun.intensity = up ? 0.45 + 0.75 * Math.sqrt(k) : 0; sun.color.setHex(up && sunAt.elevationDeg < 12 ? 0xffd9a8 : 0xfff2d4); ambient.intensity = up ? 0.95 - 0.2 * k : 0.28;   /* a low sun lights the ground at a glancing angle: more sky light keeps the picture readable */
        scene.background.setHex(up ? 0xcfe6f7 : 0x1f2a3a); scene.fog.color.setHex(up ? 0xcfe6f7 : 0x1f2a3a); reach = up ? Math.min(box.r * 5, box.h / Math.max(0.05, Math.tan(el))) : 0; }
      else { sun.position.set(box.cx + sd * 0.35, sd * 0.75, box.cz + sd * 0.55); sun.intensity = 1.05; sun.color.setHex(0xfff2d4); ambient.intensity = 0.75; scene.background.setHex(0xcfe6f7); scene.fog.color.setHex(0xcfe6f7); }
      const sh = box.r * 1.25 + 300 + reach, sc = sun.shadow.camera; sc.left = -sh; sc.right = sh; sc.top = sh; sc.bottom = -sh; sc.near = 1; sc.far = sd * 2 + sh; sc.updateProjectionMatrix();
      north.position.set(box.x1 + 140, 0, box.z0 + 60); const k = Math.max(1, box.r / 500); north.scale.setScalar(k);
    }
    function fit() {
      const fov = camera.fov * Math.PI / 180, asp = Math.max(0.3, ((el.clientWidth || 1) - insetLeft) / (el.clientHeight || 1)), need = box.r * 1.15 / Math.tan(Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * asp)) / 2);
      cam.tx = box.cx; cam.tz = box.cz; cam.ty = cam.mode === 'top' ? 0 : box.h * 0.45; cam.dist = Math.max(300, need); dirty = true;
    }
    function applyCamera() {
      const sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
      camera.position.set(cam.tx + cam.dist * sp * Math.sin(cam.theta), cam.ty + cam.dist * cp, cam.tz + cam.dist * sp * Math.cos(cam.theta));
      camera.up.set(0, 1, 0); camera.lookAt(cam.tx, cam.ty, cam.tz); camera.near = Math.max(5, cam.dist / 200); camera.far = Math.max(60000, cam.dist * 30); camera.updateProjectionMatrix();
      scene.fog.near = cam.dist * 2.5; scene.fog.far = Math.max(40000, cam.dist * 25);
    }
    function resize() { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h;
      if (insetLeft > 0) camera.setViewOffset(w, h, -insetLeft / 2, 0, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); dirty = true; }
    function loop() { if (dead) return; raf = root.requestAnimationFrame(loop); if (!dirty) return; dirty = false; applyCamera(); renderer.render(scene, camera); }

    /* Mouse, touch and wheel: drag turns, shift- or right-drag (or two fingers) moves, wheel or pinch zooms, a tap picks a part */
    const dom = renderer.domElement, ptr = new Map(); let moved = 0, pinch = 0;
    const pan = (dx, dy) => { const k = cam.dist / (el.clientHeight || 600) * 0.9, st = Math.sin(cam.theta), ct = Math.cos(cam.theta); cam.tx += (-dx * ct - dy * st) * k; cam.tz += (dx * st - dy * ct) * k; };
    const zoom = f => { cam.dist = Math.min(Math.max(120, cam.dist * f), Math.max(8000, box.r * 12)); };
    const onDown = e => { dom.setPointerCapture && dom.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, shift: e.shiftKey }); moved = 0; pinch = 0; };
    const onMove = e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (ptr.size >= 2) { const a = Array.from(ptr.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch) zoom(pinch / Math.max(1, d)); pinch = d; pan(dx / 2, dy / 2); }
      else if (p.b === 2 || p.shift || cam.mode === 'top') pan(dx, dy);
      else { cam.theta -= dx * 0.006; cam.phi = Math.min(1.5, Math.max(0.05, cam.phi - dy * 0.005)); }
      dirty = true; };
    const onUp = e => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0; if (p && moved < 5 && p.b === 0) pickAt(e.clientX, e.clientY); };
    const onWheel = e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); dirty = true; };
    const onMenu = e => e.preventDefault();
    dom.addEventListener('pointerdown', onDown); dom.addEventListener('pointermove', onMove); dom.addEventListener('pointerup', onUp); dom.addEventListener('pointercancel', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false }); dom.addEventListener('contextmenu', onMenu);
    const ro = root.ResizeObserver ? new root.ResizeObserver(resize) : null; if (ro) ro.observe(el);

    const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
    function pickAt(cx, cy) {
      const r = dom.getBoundingClientRect(); v2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, camera);
      const hit = ray.intersectObjects(pickables, false)[0], part = hit && hit.object.userData.parts && hit.object.userData.parts[hit.instanceId], grp = hit && hit.object.parent, m = grp && grp.userData.block && grp.userData.block.model;
      if (pickMark.parent) pickMark.parent.remove(pickMark); pickMark.visible = false; cardEl.style.display = 'none';
      if (part && m) {
        if (m.corners) { const c = m.corners(part), pos = new Float32Array(72); let e = 0; for (let i = 0; i < 8; i++) [1, 2, 4].forEach(bit => { if (!(i & bit)) { pos.set(c[i], e); pos.set(c[i | bit], e + 3); e += 6; } });
          pickMark.geometry.dispose(); pickMark.geometry = new THREE.BufferGeometry(); pickMark.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); grp.add(pickMark); pickMark.visible = true; }
        const d = m.describe ? m.describe(part) : { title: part.key, lines: [] };
        cardEl.textContent = ''; const t = document.createElement('div'); t.style.fontWeight = '700'; t.textContent = d.title || part.key; cardEl.appendChild(t);
        (d.lines || []).forEach(l => { const x = document.createElement('div'); x.textContent = l; cardEl.appendChild(x); }); cardEl.style.display = 'block';
        if (api.onPick) api.onPick({ part: part, block: grp.userData.block, describe: d });
      }
      dirty = true;
    }

    const api = {
      onPick: null,
      /* blocks: [{ model, xIn, zIn, azimuthDeg, label, off: [true for a module not to draw, in the engine's module order] }] */
      set: function (list, o) {
        clearArrays(); blocks = (list || []).filter(b => b && b.model && b.model.parts); let mods = 0; blocks.forEach((b, i) => { mods += addBlock(b, i); });
        measure(); if (firstSet || (o && o.fit)) { fit(); firstSet = false; } hostNote = (o && o.note) || hostNote; setNote(); dirty = true; api._modules = mods; return api;
      },
      note: function (t) { hostNote = t || ''; setNote(); return api; },
      /* Where the sun stands: azimuth from north clockwise, elevation above the horizon, both in degrees. The host works them out
         (date, hour, place); this only lights the scene and casts the shadows. sun(null) = the standing afternoon light. */
      sun: function (o) { sunAt = o && isFinite(+o.azimuthDeg) && isFinite(+o.elevationDeg) ? { azimuthDeg: +o.azimuthDeg, elevationDeg: +o.elevationDeg } : null; measure(); dirty = true; return api; },
      /* A north-up picture of the site laid flat on the ground, centred xIn east and zIn south of the origin. The lawn stays around it.
         Returns a promise. ground(null) takes the picture away. Flat only: the engine has no terrain. */
      ground: function (o) {
        const seq = ++photoSeq; if (!o || !o.image || !(o.widthIn > 0) || !(o.depthIn > 0)) { dropPhoto(); setNote(); dirty = true; return Promise.resolve(api); }
        return new Promise((ok, bad) => {
          const img = typeof o.image === 'string' ? new Image() : o.image;
          const done = () => { if (dead || seq !== photoSeq) return ok(api); dropPhoto();
            const tx = new THREE.Texture(img); tx.needsUpdate = true; try { tx.anisotropy = renderer.capabilities.getMaxAnisotropy(); } catch (e) {}
            photo = new THREE.Mesh(new THREE.PlaneGeometry(o.widthIn, o.depthIn), new THREE.MeshStandardMaterial({ map: tx, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
            photo.rotation.x = -Math.PI / 2; photo.position.set(o.xIn || 0, 1, o.zIn || 0); photo.receiveShadow = true; scene.add(photo); photoCredit = String(o.credit || ''); setNote(); dirty = true; ok(api); };
          if (typeof o.image === 'string') { img.onload = done; img.onerror = () => bad(new Error('the ground picture could not be read')); img.src = o.image; } else done();
        });
      },
      /* The host covers part of the left of the element: centre the array in the rest and keep the note clear of it. */
      inset: function (o) { const l = Math.max(0, Math.min((o && o.left) || 0, (el.clientWidth || 0) * 0.7)); if (Math.abs(l - insetLeft) < 1) return api; insetLeft = l; noteEl.style.left = (l + 10) + 'px'; resize(); fit(); return api; },
      /* 'top': straight down, north up, drag moves. '3d': the orbit view. */
      view: function (mode) { cam.mode = mode === 'top' ? 'top' : '3d'; if (cam.mode === 'top') { cam.theta = 0; cam.phi = 0.0008; } else { cam.theta = 0.65; cam.phi = 1.08; } fit(); return api; },
      fit: function () { fit(); return api; }, zoom: function (f) { zoom(f); dirty = true; return api; }, resize: function () { resize(); return api; },
      render: function () { applyCamera(); renderer.render(scene, camera); dirty = false; return api; },
      snapshot: function () { api.render(); return dom.toDataURL('image/png'); },
      state: function () { return { sun: sunAt ? { azimuthDeg: sunAt.azimuthDeg, elevationDeg: sunAt.elevationDeg, lit: sun.intensity > 0 } : null, light: [sun.position.x - box.cx, sun.position.y, sun.position.z - box.cz], ground: photo ? 'photo' : 'lawn', mode: cam.mode, blocks: blocks.length, modules: api._modules || 0, meshes: pickables.length, parts: blocks.reduce((a, b) => a + b.model.parts.length, 0), extentIn: { width: box.x1 - box.x0, depth: box.z1 - box.z0 }, camera: { theta: cam.theta, phi: cam.phi, dist: cam.dist } }; },
      dispose: function () {
        dead = true; root.cancelAnimationFrame(raf); if (ro) ro.disconnect();
        dom.removeEventListener('pointerdown', onDown); dom.removeEventListener('pointermove', onMove); dom.removeEventListener('pointerup', onUp); dom.removeEventListener('pointercancel', onUp); dom.removeEventListener('wheel', onWheel); dom.removeEventListener('contextmenu', onMenu);
        clearArrays(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(mm => { if (mm.map) mm.map.dispose(); mm.dispose(); }); } });
        Object.keys(mats).forEach(k => mats[k].dispose()); unitBox.dispose(); unitCyl.dispose(); pickMark.geometry.dispose(); renderer.dispose();
        [dom, noteEl, cardEl].forEach(n => { if (n.parentNode) n.parentNode.removeChild(n); });
      }
    };
    setNote(); resize(); loop();
    return api;
  }

  return { create: create, loadEngine: loadEngine, rowModel: rowModel, place: place, yaw: yaw, webMapTile: webMapTile, ENGINE_FILES: ENGINE_FILES };
});
