// Landmarks are normalized (0..1) in the un-mirrored camera frame.
// Everything returned from classify() is already mirrored (x = 1 - x) so it
// lines up with the CSS-mirrored <video>.
const AR = 16 / 9;
const dist = (a, b) => Math.hypot((a.x - b.x) * AR, a.y - b.y);

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11],
  [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

export function classify(lm, wasPinching = false) {
  const size = dist(lm[0], lm[9]) || 0.1;
  const ratio = dist(lm[4], lm[8]) / size;
  let curled = 0;
  let extended = 0;
  for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) {
    const dt = dist(lm[tip], lm[0]);
    const dp = dist(lm[pip], lm[0]);
    if (dt < dp * 0.9) curled++;
    else if (dt > dp * 1.15) extended++;
  }
  const fist = curled === 4;
  const pinch = !fist && ratio < (wasPinching ? 0.5 : 0.3); // hysteresis
  const open = !pinch && !fist && extended >= 4;
  const mx = (lm[4].x + lm[8].x) / 2;
  const my = (lm[4].y + lm[8].y) / 2;
  return {
    pinch, fist, open, ratio,
    pinchPoint: { x: 1 - mx, y: my },
    palm: { x: 1 - lm[9].x, y: lm[9].y },
  };
}

export function drawHand(ctx, lm, W, H, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [a, b] of CONNECTIONS) {
    ctx.moveTo((1 - lm[a].x) * W, lm[a].y * H);
    ctx.lineTo((1 - lm[b].x) * W, lm[b].y * H);
  }
  ctx.stroke();
  for (const p of lm) {
    ctx.beginPath();
    ctx.arc((1 - p.x) * W, p.y * H, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
