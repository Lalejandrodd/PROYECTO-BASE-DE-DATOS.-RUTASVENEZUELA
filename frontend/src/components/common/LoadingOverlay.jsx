import './LoadingOverlay.css';

/* ─── Geometría (viewBox 120×80) ─── */
const REAR = { x: 28, y: 58 };
const FRONT = { x: 92, y: 58 };
const BB = { x: 56, y: 58 };       // pedalier
const HIP = { x: 50, y: 32 };      // cadera sobre el sillín
const CRANK = 8;                   // largo de la biela
const THIGH = 19;
const SHIN = 21;
const FRAMES = 36;

/* Cinemática inversa de 2 segmentos: devuelve la rodilla (flexión hacia delante) */
function knee(foot) {
  const dx = foot.x - HIP.x;
  const dy = foot.y - HIP.y;
  const d = Math.hypot(dx, dy);
  const a = (THIGH ** 2 - SHIN ** 2 + d ** 2) / (2 * d);
  const h = Math.sqrt(Math.max(THIGH ** 2 - a ** 2, 0));
  const ux = dx / d;
  const uy = dy / d;
  const px = HIP.x + a * ux;
  const py = HIP.y + a * uy;
  const c1 = { x: px - h * uy, y: py + h * ux };
  const c2 = { x: px + h * uy, y: py - h * ux };
  return c1.x > c2.x ? c1 : c2;
}

/* Genera los fotogramas del recorrido de una pierna + su biela */
function buildFrames(offset) {
  const legs = [];
  const cranks = [];
  for (let i = 0; i <= FRAMES; i += 1) {
    const ang = (i / FRAMES) * Math.PI * 2 + offset;
    const foot = {
      x: BB.x + CRANK * Math.cos(ang),
      y: BB.y + CRANK * Math.sin(ang),
    };
    const k = knee(foot);
    const f = (n) => n.toFixed(2);
    legs.push(`M${f(HIP.x)} ${f(HIP.y)} L${f(k.x)} ${f(k.y)} L${f(foot.x)} ${f(foot.y)}`);
    cranks.push(`M${BB.x} ${BB.y} L${f(foot.x)} ${f(foot.y)}`);
  }
  return { legs: legs.join(';'), cranks: cranks.join(';') };
}

const NEAR = buildFrames(0);
const FAR = buildFrames(Math.PI);
const DUR = '1.2s';

function Wheel({ cx, cy }) {
  return (
    <g className="cyclist-wheel" style={{ transformOrigin: `${cx}px ${cy}px` }}>
      <circle cx={cx} cy={cy} r="13" />
      <line x1={cx - 13} y1={cy} x2={cx + 13} y2={cy} className="cyclist-soft" />
    </g>
  );
}

function Pedaling({ frames, className }) {
  return (
    <g className={className}>
      <path d={frames.cranks.split(';')[0]}>
        <animate attributeName="d" dur={DUR} repeatCount="indefinite" values={frames.cranks} />
      </path>
      <path d={frames.legs.split(';')[0]}>
        <animate attributeName="d" dur={DUR} repeatCount="indefinite" values={frames.legs} />
      </path>
    </g>
  );
}

export default function LoadingOverlay({ visible = false, mensaje = 'Cargando...' }) {
  if (!visible) return null;

  return (
    <div className="loading-overlay" role="status" aria-live="polite" aria-label={mensaje}>
      <div className="loading-overlay__box">
        <svg
          className="cyclist-svg"
          viewBox="0 0 120 80"
          width="120"
          height="80"
          fill="none"
          aria-hidden="true"
        >
          {/* Pierna lejana */}
          <Pedaling frames={FAR} className="cyclist-far" />

          {/* Ruedas */}
          <Wheel cx={REAR.x} cy={REAR.y} />
          <Wheel cx={FRONT.x} cy={FRONT.y} />

          {/* Cuadro */}
          <path d={`M${REAR.x} ${REAR.y} L${BB.x} ${BB.y} L50 36 L${REAR.x} ${REAR.y}`} />
          <path d={`M${BB.x} ${BB.y} L82 38 L50 36`} />
          <path d={`M82 38 L${FRONT.x} ${FRONT.y}`} />
          {/* manillar y sillín */}
          <path d="M82 38 L85 31 L89 31" />
          <path d="M45 33 L53 33" />

          {/* Ciclista: torso, brazo y cabeza */}
          <path d={`M${HIP.x} ${HIP.y} L66 18 L85 31`} />
          <circle cx="71" cy="11" r="4.5" />

          {/* Pierna cercana */}
          <Pedaling frames={NEAR} className="cyclist-near" />
        </svg>
      </div>
    </div>
  );
}
