import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useHandTracking } from '../hooks/useHandTracking';
import { classify, drawHand } from '../lib/gestures';
import Stage from '../components/Stage';

const SHAPES = {
  Sphere: () => new THREE.SphereGeometry(0.7, 48, 32),
  Cube: () => new THREE.BoxGeometry(1.1, 1.1, 1.1),
  Torus: () => new THREE.TorusGeometry(0.6, 0.24, 32, 96),
  Cone: () => new THREE.ConeGeometry(0.65, 1.3, 48),
  Icosahedron: () => new THREE.IcosahedronGeometry(0.8, 0),
  Knot: () => new THREE.TorusKnotGeometry(0.5, 0.18, 128, 24),
};
const HUES = [190, 215, 265, 300, 330];
const MAX_OBJECTS = 12;
const FIST_HOLD_MS = 450;

const newHand = () => ({ pinching: false, grabbed: null, offset: new THREE.Vector3(), fistSince: null, fistDone: false });

export default function StudioMode({ onBack }) {
  const [shape, setShape] = useState('Sphere');
  const [gesture, setGesture] = useState('No hand');
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
  const mountRef = useRef(null);
  const fxRef = useRef(null);
  const appRef = useRef(null);
  const labelRef = useRef('');
  const label = (t) => { if (labelRef.current !== t) { labelRef.current = t; setGesture(t); } };

  const onFrame = useCallback((res) => {
    const app = appRef.current, f = fxRef.current;
    if (!app || !f) return;
    const W = f.width, H = f.height;
    const ctx = f.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const now = performance.now();
    const lms = res.landmarks || [];
    const gs = lms.slice(0, 2).map((lm, i) => {
      const g = classify(lm, app.hands[i].pinching);
      drawHand(ctx, lm, W, H, g.pinch ? '#22d3ee' : g.fist ? '#f472b6' : '#a855f7');
      return g;
    });
    for (let i = gs.length; i < 2; i++) Object.assign(app.hands[i], newHand());
    const world = (p) => new THREE.Vector3((p.x * 2 - 1) * app.halfW, -(p.y * 2 - 1) * app.halfH, 0);

    if (gs.length === 0) { app.two = null; label('No hand'); return; }

    // ---- two hands pinching: move / resize / rotate ----
    if (gs.length === 2 && gs[0].pinch && gs[1].pinch) {
      const A = world(gs[0].pinchPoint), B = world(gs[1].pinchPoint);
      const d = A.distanceTo(B);
      const ang = Math.atan2(B.y - A.y, B.x - A.x);
      const mid = A.clone().add(B).multiplyScalar(0.5);
      if (!app.two) {
        const o = app.hands[0].grabbed || app.hands[1].grabbed || app.selected || app.nearest(mid, 99);
        if (o && !o.dying) app.two = { o, d0: Math.max(d, 0.3), s0: o.targetScale, a0: ang, r0: o.zRot };
      }
      for (const h of app.hands) { h.pinching = true; h.grabbed = null; }
      if (app.two) {
        const { o, d0, s0, a0, r0 } = app.two;
        o.targetScale = THREE.MathUtils.clamp((s0 * d) / d0, 0.35, 4);
        o.zRot = r0 + (ang - a0);
        o.target.copy(mid);
        app.select(o);
      }
      label('Two-hand resize and rotate');
      return;
    }
    app.two = null;

    // ---- single-hand gestures ----
    let text = 'Hand tracked';
    gs.forEach((g, i) => {
      const st = app.hands[i];
      const other = app.hands[1 - i];
      const pt = world(g.pinchPoint);
      if (g.pinch) {
        text = 'Pinch';
        if (!st.pinching && !other.pinching) {
          let o = app.nearest(pt, 1.2);
          if (o) st.offset.copy(o.target).sub(pt);
          else { o = app.spawn(shapeRef.current, pt); st.offset.set(0, 0, 0); }
          st.grabbed = o;
          app.select(o);
        }
        if (st.grabbed && !st.grabbed.dying) st.grabbed.target.copy(pt).add(st.offset);
      } else {
        st.grabbed = null;
      }
      st.pinching = g.pinch;

      if (g.open) text = 'Open palm: released';
      if (g.fist) {
        text = 'Fist';
        st.fistSince ??= now;
        if (!st.fistDone && now - st.fistSince > FIST_HOLD_MS) {
          const target = app.nearest(world(g.palm), 1.6) || app.selected;
          if (target) app.remove(target);
          st.fistDone = true;
        }
      } else { st.fistSince = null; st.fistDone = false; }
    });
    label(text);
  }, []);

  const { videoRef, state, retry } = useHandTracking(onFrame);

  // ---- Three.js scene: created when tracking is ready, fully disposed on cleanup ----
  useEffect(() => {
    if (state.status !== 'ready') return undefined;
    const mount = mountRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    camera.position.set(0, 0, 10);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTex = pmrem.fromScene(room, 0.04).texture;
    room.dispose?.();
    scene.environment = envTex;

    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(4, 6, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const cyan = new THREE.PointLight(0x22d3ee, 90, 0, 2); cyan.position.set(-6, 2, 4);
    const purple = new THREE.PointLight(0xa855f7, 90, 0, 2); purple.position.set(6, -2, 4);
    scene.add(cyan, purple);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.35 }));
    ground.position.z = -1.3;
    ground.receiveShadow = true;
    scene.add(ground);

    const geoms = {};
    const app = {
      objs: [], selected: null, two: null, halfW: 1, halfH: 1,
      hands: [newHand(), newHand()],
      spawn(name, pos) {
        const live = app.objs.filter((o) => !o.dying);
        if (live.length >= MAX_OBJECTS) app.remove(live[0]);
        geoms[name] ??= SHAPES[name]();
        const hue = HUES[Math.floor(Math.random() * HUES.length)];
        const color = new THREE.Color().setHSL(hue / 360, 0.85, 0.55);
        const mat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.4, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, emissive: color, emissiveIntensity: 0 });
        const mesh = new THREE.Mesh(geoms[name], mat);
        mesh.castShadow = true;
        mesh.position.copy(pos);
        mesh.scale.setScalar(0.001);
        scene.add(mesh);
        const o = { mesh, mat, target: pos.clone(), scale: 0.001, targetScale: 1, zRot: 0, phase: Math.random() * 6, dying: false };
        app.objs.push(o);
        return o;
      },
      nearest(p, maxDist) {
        let best = null, bd = Infinity;
        for (const o of app.objs) {
          if (o.dying) continue;
          const d = o.mesh.position.distanceTo(p);
          if (d < bd && d < maxDist * Math.max(o.scale, 0.6)) { best = o; bd = d; }
        }
        return best;
      },
      select(o) {
        if (app.selected && app.selected !== o) app.selected.mat.emissiveIntensity = 0;
        app.selected = o;
        if (o) o.mat.emissiveIntensity = 0.35;
      },
      remove(o) {
        o.dying = true; o.targetScale = 0;
        if (app.selected === o) app.selected = null;
        for (const h of app.hands) if (h.grabbed === o) h.grabbed = null;
        if (app.two?.o === o) app.two = null;
      },
      clearAll() { app.objs.forEach((o) => app.remove(o)); },
    };
    appRef.current = app;
    app.api = app;

    const resize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      app.halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
      app.halfW = app.halfH * camera.aspect;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    const clock = new THREE.Clock();
    let t = 0;
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.05);
      t += dt;
      const kPos = 1 - Math.exp(-dt * 14), kScale = 1 - Math.exp(-dt * 10);
      for (let i = app.objs.length - 1; i >= 0; i--) {
        const o = app.objs[i];
        o.mesh.position.lerp(o.target, kPos);
        o.scale += (o.targetScale - o.scale) * kScale;
        o.mesh.scale.setScalar(Math.max(o.scale, 0.001));
        o.mesh.rotation.y += dt * 0.7;
        o.mesh.rotation.x = Math.sin(t + o.phase) * 0.25;
        o.mesh.rotation.z += (o.zRot - o.mesh.rotation.z) * kScale;
        if (o.dying && o.scale < 0.03) {
          scene.remove(o.mesh);
          o.mat.dispose();
          app.objs.splice(i, 1);
        }
      }
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      appRef.current = null;
      app.objs.forEach((o) => o.mat.dispose());
      Object.values(geoms).forEach((g) => g.dispose());
      ground.geometry.dispose();
      ground.material.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [state.status]);

  const w = state.size?.w ?? 1280, h = state.size?.h ?? 720;
  return (
    <div className="mode">
      <header className="topbar glass">
        <button className="btn" onClick={onBack}>Back to dashboard</button>
        <h2>3D Gesture Studio</h2>
        <span className={`chip ${state.status === 'ready' ? 'on' : ''}`}>{state.status === 'ready' ? gesture : 'Starting'}</span>
      </header>
      <div className="layout">
        <Stage videoRef={videoRef} state={state} retry={retry}>
          <div ref={mountRef} className="layer three" />
          <canvas ref={fxRef} className="layer" width={w} height={h} />
        </Stage>
        <aside className="side">
          <section className="glass">
            <h3>Gestures</h3>
            <ul className="guide">
              <li><b>Pinch</b> in empty space to create the chosen shape</li>
              <li><b>Pinch</b> on a shape to grab it, then move your hand</li>
              <li><b>Open palm</b> to release</li>
              <li><b>Fist</b> held for half a second removes the shape under your hand, or the last selected one</li>
              <li><b>Both hands pinching</b>: spread to resize, twist to rotate</li>
            </ul>
          </section>
          <section className="glass">
            <h3>Shape to create</h3>
            <div className="row">
              {Object.keys(SHAPES).map((n) => (
                <button key={n} className={`btn ${shape === n ? 'primary' : ''}`} onClick={() => setShape(n)}>{n}</button>
              ))}
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" onClick={() => appRef.current?.clearAll()}>Remove all</button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
