import { useCallback, useRef, useState } from 'react';
import { useHandTracking } from '../hooks/useHandTracking';
import { classify, drawHand } from '../lib/gestures';
import Stage from '../components/Stage';

const COLORS = ['#22d3ee', '#3b82f6', '#a855f7', '#f472b6', '#facc15', '#4ade80', '#ffffff'];
const MAX_UNDO = 15;

export default function DrawMode({ onBack }) {
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(8);
  const [tool, setTool] = useState('brush');
  const [showCam, setShowCam] = useState(true);
  const [gesture, setGesture] = useState('No hand');

  const drawRef = useRef(null);
  const fxRef = useRef(null);
  const cfg = useRef({});
  cfg.current = { color, size, tool };
  const s = useRef({ pinching: false, last: null, lastMid: null, sm: null, undo: [], label: '' });

  const label = (t) => { if (s.current.label !== t) { s.current.label = t; setGesture(t); } };
  const pushUndo = () => {
    const c = drawRef.current;
    s.current.undo.push(c.getContext('2d').getImageData(0, 0, c.width, c.height));
    if (s.current.undo.length > MAX_UNDO) s.current.undo.shift();
  };

  const onFrame = useCallback((res) => {
    const c = drawRef.current, f = fxRef.current;
    if (!c || !f) return;
    const W = c.width, H = c.height;
    const fx = f.getContext('2d');
    fx.clearRect(0, 0, W, H);
    const st = s.current;
    const lm = res.landmarks?.[0];
    if (!lm) { st.pinching = false; st.last = null; label('No hand'); return; }

    const g = classify(lm, st.pinching);
    drawHand(fx, lm, W, H, g.pinch ? '#22d3ee' : '#a855f7');
    const { color, size, tool } = cfg.current;
    const raw = { x: g.pinchPoint.x * W, y: g.pinchPoint.y * H };
    const radius = tool === 'eraser' ? size * 1.5 : size / 2;
    fx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    fx.lineWidth = 2;
    fx.beginPath();
    fx.arc(raw.x, raw.y, Math.max(radius, 6), 0, Math.PI * 2);
    fx.stroke();

    const ctx = c.getContext('2d');
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.lineWidth = tool === 'eraser' ? size * 3 : size;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = color; ctx.shadowBlur = tool === 'eraser' ? 0 : size * 1.2;

    if (g.pinch) {
      if (!st.pinching) {
        pushUndo();
        st.sm = { ...raw }; st.last = { ...raw }; st.lastMid = { ...raw };
        ctx.beginPath(); ctx.arc(raw.x, raw.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        st.sm.x += (raw.x - st.sm.x) * 0.45;
        st.sm.y += (raw.y - st.sm.y) * 0.45;
        const mid = { x: (st.last.x + st.sm.x) / 2, y: (st.last.y + st.sm.y) / 2 };
        ctx.beginPath();
        ctx.moveTo(st.lastMid.x, st.lastMid.y);
        ctx.quadraticCurveTo(st.last.x, st.last.y, mid.x, mid.y);
        ctx.stroke();
        st.lastMid = mid; st.last = { ...st.sm };
      }
      label(tool === 'eraser' ? 'Erasing' : 'Drawing');
    } else {
      label(g.fist ? 'Fist' : g.open ? 'Open palm' : 'Hand tracked');
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    st.pinching = g.pinch;
  }, []);

  const { videoRef, state, retry } = useHandTracking(onFrame);

  const undo = () => {
    const snap = s.current.undo.pop();
    if (snap) drawRef.current.getContext('2d').putImageData(snap, 0, 0);
  };
  const clear = () => {
    const c = drawRef.current;
    pushUndo();
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
  };
  const save = () => {
    const c = drawRef.current, v = videoRef.current;
    const out = document.createElement('canvas');
    out.width = c.width; out.height = c.height;
    const o = out.getContext('2d');
    o.fillStyle = '#05060f'; o.fillRect(0, 0, out.width, out.height);
    if (showCam && v) { o.save(); o.translate(out.width, 0); o.scale(-1, 1); o.drawImage(v, 0, 0, out.width, out.height); o.restore(); }
    o.drawImage(c, 0, 0);
    out.toBlob((b) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `airspace-drawing-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  };

  const w = state.size?.w ?? 1280, h = state.size?.h ?? 720;
  return (
    <div className="mode">
      <header className="topbar glass">
        <button className="btn" onClick={onBack}>Back to dashboard</button>
        <h2>Air Drawing</h2>
        <span className={`chip ${state.status === 'ready' ? 'on' : ''}`}>{state.status === 'ready' ? gesture : 'Starting'}</span>
      </header>
      <div className="layout">
        <Stage videoRef={videoRef} state={state} retry={retry} showVideo={showCam}>
          <canvas ref={drawRef} className="layer" width={w} height={h} />
          <canvas ref={fxRef} className="layer" width={w} height={h} />
        </Stage>
        <aside className="side">
          <section className="glass">
            <h3>Gestures</h3>
            <ul className="guide">
              <li><b>Pinch</b> thumb and index finger to draw</li>
              <li><b>Release</b> the pinch to lift the pen</li>
              <li>The pen follows the point between your fingertips</li>
            </ul>
          </section>
          <section className="glass">
            <h3>Brush</h3>
            <div className="swatches">
              {COLORS.map((c) => (
                <button key={c} aria-label={`Colour ${c}`} className={`swatch ${color === c && tool === 'brush' ? 'sel' : ''}`}
                  style={{ background: c }} onClick={() => { setColor(c); setTool('brush'); }} />
              ))}
            </div>
            <label className="range">Size {size}px
              <input type="range" min="2" max="40" value={size} onChange={(e) => setSize(+e.target.value)} />
            </label>
            <div className="row">
              <button className={`btn ${tool === 'brush' ? 'primary' : ''}`} onClick={() => setTool('brush')}>Brush</button>
              <button className={`btn ${tool === 'eraser' ? 'primary' : ''}`} onClick={() => setTool('eraser')}>Eraser</button>
            </div>
          </section>
          <section className="glass">
            <h3>Canvas</h3>
            <div className="row">
              <button className="btn" onClick={undo}>Undo</button>
              <button className="btn" onClick={clear}>Clear</button>
              <button className="btn" onClick={() => setShowCam((v) => !v)}>{showCam ? 'Hide camera' : 'Show camera'}</button>
              <button className="btn primary" onClick={save}>Save image</button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
