import { useEffect, useState } from 'react';
import DrawMode from './modes/DrawMode';
import StudioMode from './modes/StudioMode';

const MODES = [
  { id: 'draw', title: 'Air Drawing', text: 'Pinch your fingers and paint in the air with glowing brushes. Save the result as an image.' },
  { id: 'studio', title: '3D Gesture Studio', text: 'Create, grab, resize and remove lit 3D objects floating over your camera view.' },
];

function useCameraStatus() {
  const [perm, setPerm] = useState('unknown');
  const [device, setDevice] = useState('unknown');
  useEffect(() => {
    let off = () => {};
    navigator.permissions?.query({ name: 'camera' }).then((p) => {
      setPerm(p.state);
      p.onchange = () => setPerm(p.state);
      off = () => { p.onchange = null; };
    }).catch(() => {});
    navigator.mediaDevices?.enumerateDevices().then((d) => setDevice(d.some((x) => x.kind === 'videoinput') ? 'found' : 'missing')).catch(() => {});
    return () => off();
  }, []);
  return { perm, device };
}

export default function App() {
  const [mode, setMode] = useState(null);
  const [picked, setPicked] = useState('draw');
  const { perm, device } = useCameraStatus();

  if (mode === 'draw') return <DrawMode onBack={() => setMode(null)} />;
  if (mode === 'studio') return <StudioMode onBack={() => setMode(null)} />;

  const permText = { granted: 'Camera access granted', prompt: 'Camera access will be requested', denied: 'Camera access blocked in browser', unknown: 'Camera access not checked yet' }[perm] ?? 'Camera access unknown';
  const devText = { found: 'Webcam detected', missing: 'No webcam detected', unknown: 'Looking for webcam' }[device];
  const permClass = perm === 'granted' ? 'ok' : perm === 'denied' ? 'bad' : '';
  return (
    <main className="landing">
      <h1 className="brand">AIRSPACE</h1>
      <p className="tagline">Your Hands. Your Imagination. No Limits.</p>
      <div className="cards">
        {MODES.map((m) => (
          <button key={m.id} className={`card glass ${picked === m.id ? 'sel' : ''}`} onClick={() => setPicked(m.id)} aria-pressed={picked === m.id}>
            <h2>{m.title}</h2>
            <p>{m.text}</p>
          </button>
        ))}
      </div>
      <button className="btn primary big" onClick={() => setMode(picked)}>Start Experience</button>
      <div className="status">
        <span className={`pill ${permClass}`}>{permText}</span>
        <span className={`pill ${device === 'found' ? 'ok' : device === 'missing' ? 'bad' : ''}`}>{devText}</span>
        <span className="pill">Hand tracking loads when you start</span>
      </div>
    </main>
  );
}
