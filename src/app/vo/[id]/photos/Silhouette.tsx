/**
 * Silhouette de cadrage pour chaque vue. Dessin volontairement simple : elle montre l'angle
 * attendu (3/4 avant ou arrière, côté conducteur ou passager, intérieur), pas une voiture précise.
 */
type Kind = "front" | "rear" | "dash" | "seats-front" | "seats-rear" | "free";

function kindOf(view: string): { kind: Kind; mirror: boolean } {
  if (view.startsWith("front-")) return { kind: "front", mirror: view.endsWith("right") };
  // 3/4 arrière côté conducteur : l'arrière est à droite de l'image (cf. samples/nadautos/clio).
  if (view.startsWith("rear-")) return { kind: "rear", mirror: view.endsWith("left") };
  if (view.startsWith("dash")) return { kind: "dash", mirror: false };
  if (view === "seats-front") return { kind: "seats-front", mirror: false };
  if (view === "seats-rear") return { kind: "seats-rear", mirror: false };
  return { kind: "free", mirror: false };
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** 3/4 avant, avant à gauche du dessin (vue « avant gauche » : on voit le flanc conducteur). */
function Front() {
  return (
    <g {...stroke}>
      <path d="M30 150 L40 115 Q60 105 95 100 L135 62 Q150 52 175 52 L250 54 Q272 56 286 72 L312 104 Q332 110 336 126 L338 150" />
      <path d="M30 150 L72 156 M150 160 L262 160 M318 156 L338 150" />
      <path d="M102 100 L140 66 L190 64 L190 100 Z M198 100 L198 64 L250 66 Q264 68 274 84 L286 100 Z" />
      <path d="M40 118 L92 112 M38 132 L62 132" />
      <circle cx="110" cy="160" r="30" />
      <circle cx="110" cy="160" r="13" />
      <circle cx="290" cy="158" r="28" />
      <circle cx="290" cy="158" r="12" />
    </g>
  );
}

/** 3/4 arrière, arrière à gauche du dessin (vue « arrière droit »). */
function Rear() {
  return (
    <g {...stroke}>
      <path d="M34 146 L36 112 Q44 102 62 98 L96 62 Q110 52 132 52 L232 54 Q256 56 270 74 L300 104 Q330 110 336 128 L338 150" />
      <path d="M34 146 L74 154 M150 160 L262 160 M318 156 L338 150" />
      <path d="M100 98 L126 64 L180 64 L180 100 Z M188 100 L188 64 L236 66 Q250 68 262 86 L272 100 Z" />
      <path d="M38 112 L66 112 L66 128 L38 128 M80 70 L64 96" />
      <circle cx="110" cy="160" r="30" />
      <circle cx="110" cy="160" r="13" />
      <circle cx="290" cy="158" r="28" />
      <circle cx="290" cy="158" r="12" />
    </g>
  );
}

function Dash() {
  return (
    <g {...stroke}>
      <path d="M20 70 Q180 30 340 70 L340 130 Q180 112 20 130 Z" />
      <circle cx="120" cy="140" r="38" />
      <path d="M82 140 L158 140 M120 140 L120 178" />
      <rect x="160" y="74" width="70" height="40" rx="6" />
      <path d="M250 84 L300 84 M250 100 L300 100" />
    </g>
  );
}

function Seats({ rear }: { rear: boolean }) {
  const seat = (x: number) => (
    <g key={x}>
      <path d={`M${x} 168 L${x} 112 Q${x} 92 ${x + 20} 90 L${x + 60} 90 Q${x + 80} 92 ${x + 80} 112 L${x + 80} 168`} />
      <rect x={x + 18} y={52} width={44} height={34} rx={12} />
    </g>
  );
  return <g {...stroke}>{rear ? [seat(60), seat(140), seat(220)].map((s) => s) : [seat(70), seat(210)]}</g>;
}

function Free() {
  return (
    <g {...stroke}>
      <rect x="110" y="70" width="140" height="96" rx="14" />
      <circle cx="180" cy="118" r="30" />
      <path d="M140 70 L152 50 L208 50 L220 70" />
    </g>
  );
}

export function Silhouette({ view, className }: { view: string; className?: string }) {
  const { kind, mirror } = kindOf(view);
  return (
    <svg viewBox="0 0 360 200" className={className} aria-hidden="true">
      <g transform={mirror ? "translate(360 0) scale(-1 1)" : undefined}>
        {kind === "front" && <Front />}
        {kind === "rear" && <Rear />}
        {kind === "dash" && <Dash />}
        {kind === "seats-front" && <Seats rear={false} />}
        {kind === "seats-rear" && <Seats rear />}
        {kind === "free" && <Free />}
      </g>
    </svg>
  );
}
