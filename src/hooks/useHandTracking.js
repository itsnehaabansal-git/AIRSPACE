import { useCallback, useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/**
 * Opens the webcam, loads the MediaPipe Hand Landmarker and calls onFrame(result)
 * for every new video frame. Everything is torn down on unmount.
 * status: starting | loading | ready | denied | nocamera | error
 */
export function useHandTracking(onFrame) {
  const videoRef = useRef(null);
  const cb = useRef(onFrame);
  cb.current = onFrame;
  const [state, setState] = useState({ status: 'starting', message: '', size: null });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let stream = null;
    let landmarker = null;
    const video = videoRef.current;
    const fail = (status, message) => !cancelled && setState({ status, message, size: null });

    (async () => {
      setState({ status: 'starting', message: '', size: null });
      if (!navigator.mediaDevices?.getUserMedia) {
        return fail('error', 'This browser cannot access the camera. Open the app in Chrome on http://localhost or HTTPS.');
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        });
      } catch (e) {
        if (e.name === 'NotAllowedError' || e.name === 'SecurityError')
          return fail('denied', 'Camera access was blocked. Click the camera icon in the address bar, allow access, then retry.');
        if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError')
          return fail('nocamera', 'No camera was found. Connect a webcam and retry.');
        if (e.name === 'NotReadableError')
          return fail('nocamera', 'The camera is in use by another app. Close it and retry.');
        return fail('error', `Could not start the camera: ${e.message || e.name}`);
      }
      if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }

      video.srcObject = stream;
      try { await video.play(); } catch { /* harmless for muted video */ }
      if (cancelled) return;
      setState({ status: 'loading', message: '', size: null });

      try {
        const fileset = await FilesetResolver.forVisionTasks(WASM);
        const options = (delegate) => ({
          baseOptions: { modelAssetPath: MODEL, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        try { landmarker = await HandLandmarker.createFromOptions(fileset, options('GPU')); }
        catch { landmarker = await HandLandmarker.createFromOptions(fileset, options('CPU')); }
      } catch (e) {
        return fail('error', 'Could not download the hand tracking model. Check your internet connection and retry.');
      }
      if (cancelled) { landmarker.close(); landmarker = null; return; }

      setState({ status: 'ready', message: '', size: { w: video.videoWidth || 1280, h: video.videoHeight || 720 } });

      let lastTime = -1;
      const loop = () => {
        raf = requestAnimationFrame(loop);
        if (video.readyState < 2 || video.currentTime === lastTime) return;
        lastTime = video.currentTime;
        try { cb.current(landmarker.detectForVideo(video, performance.now())); }
        catch (err) { console.error(err); }
      };
      loop();
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
      landmarker?.close();
    };
  }, [attempt]);

  return { videoRef, state, retry };
}
