/** Ilustrações próprias do TrackHealth: objetos do treino e da cozinha, sempre na mesma luz e paleta. */
const P = { e: '#4a3399', m: '#7c5cd6', c: '#b9a5f0', b: '#efeafc', r: '#f2a7c3', w: '#fff' }
type Q = { className?: string }
export const Logo = ({ className = 'size-10' }: Q) => (
  <svg viewBox="0 0 512 512" className={className} aria-hidden><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#5A3FB5" /><stop offset="1" stopColor="#9C7DEB" /></linearGradient></defs>
    <rect width="512" height="512" rx="150" fill="url(#lg)" /><rect x="106" y="134" width="300" height="92" rx="26" fill="#fff" /><path d="M151 226v-34M193 226v-50M319 226v-50M361 226v-34" stroke={P.m} strokeWidth="14" strokeLinecap="round" /><path d="M256 180v200" stroke="#fff" strokeWidth="72" strokeLinecap="round" /></svg>
)
const Garrafa = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}><rect x="13" y="0" width="24" height="16" rx="5" fill={P.e} /><path d="M8 24q0-8 8-8h18q8 0 8 8v4q8 6 8 16v72q0 12-12 12H12q-12 0-12-12V44q0-10 8-16z" fill={P.b} /><path d="M0 62q12-7 25 0t25 0v54q0 12-12 12H12q-12 0-12-12z" fill={P.c} /><path d="M8 46v62" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8" /><path d="M42 56h-8M42 72h-12M42 88h-8M42 104h-12" stroke={P.m} strokeWidth="3" strokeLinecap="round" /></g>
)
const Halter = ({ x, y, a = 0, k = 1 }: { x: number; y: number; a?: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${k})`}><rect x="30" y="24" width="84" height="12" rx="6" fill={P.b} /><rect x="0" y="14" width="14" height="32" rx="6" fill={P.c} /><rect x="12" y="0" width="22" height="60" rx="9" fill={P.m} /><rect x="110" y="0" width="22" height="60" rx="9" fill={P.m} /><rect x="130" y="14" width="14" height="32" rx="6" fill={P.c} /><path d="M18 10v30M116 10v30" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".45" /></g>
)
const Maca = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M32 16C18 6 0 14 0 36c0 22 14 38 24 38 5 0 6-2 10-2s5 2 10 2c10 0 22-16 22-38C66 14 47 6 32 16z" fill={P.r} /><path d="M33 16q-1-10 6-16" stroke={P.e} strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M38 9q10-10 20-4-6 11-20 4z" fill="#8fd3bf" /><path d="M10 34q1-10 9-13" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" /></g>
)
const Fundo = ({ claro }: { claro?: boolean }) => <path d="M38 60C62 8 150-6 196 34s36 104-16 128S30 176 14 134 20 98 38 60z" fill={claro ? '#ffffff26' : P.b} />
export const ArteInicio = ({ className }: Q) => <svg viewBox="0 0 230 180" className={className} aria-hidden><Fundo claro /><Garrafa x={132} y={24} k={1.02} /><Halter x={16} y={98} a={-8} k={0.95} /><Maca x={74} y={34} k={0.9} /><path d="M20 160h186" stroke="#ffffff55" strokeWidth="4" strokeLinecap="round" /></svg>
export const ArteAcademia = ({ className }: Q) => (
  <svg viewBox="0 0 230 180" className={className} aria-hidden><Fundo /><g><path d="M92 62q0-34 28-34t28 34" fill="none" stroke={P.e} strokeWidth="13" /><path d="M78 150q-14-22-6-50 6-26 48-26t48 26q8 28-6 50-3 6-12 6H90q-9 0-12-6z" fill={P.m} /><circle cx="120" cy="116" r="21" fill={P.w} /><path d="M111 109h18M120 109v17" stroke={P.m} strokeWidth="6" strokeLinecap="round" /><path d="M86 104q3-14 14-18" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".5" /></g><Halter x={152} y={133} k={0.42} /><path d="M14 160h196" stroke={P.c} strokeWidth="4" strokeLinecap="round" /></svg>
)
export const ArteCasa = ({ className }: Q) => (
  <svg viewBox="0 0 230 180" className={className} aria-hidden><Fundo /><path d="M66 46q0-20 20-20t20 20" fill="none" stroke={P.e} strokeWidth="9" /><path d="M42 80q0-40 44-40t44 40v66q0 12-12 12H54q-12 0-12-12z" fill={P.m} /><rect x="56" y="98" width="60" height="42" rx="11" fill={P.c} /><path d="M56 112h60" stroke={P.e} strokeWidth="4" /><rect x="82" y="108" width="8" height="13" rx="3" fill={P.w} /><path d="M56 74q4-16 20-18" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".5" /><Garrafa x={144} y={74} k={0.65} /><Garrafa x={180} y={74} k={0.65} /><path d="M20 160h196" stroke={P.c} strokeWidth="4" strokeLinecap="round" /></svg>
)
export const ArteCardio = ({ className }: Q) => (
  <svg viewBox="0 0 230 180" className={className} aria-hidden><Fundo /><path d="M36 126V74q0-9 9-7l15 5q12 3 19-7l3-4q5-6 12-1l48 40q9 7 25 9 25 3 29 21l1 7z" fill={P.m} /><path d="M36 100q26 15 58 8l26 18H36z" fill={P.e} opacity=".45" /><path d="M94 80l15-11M107 91l15-11M120 102l15-11" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><path d="M28 130q0-6 6-6h162q7 0 7 7 0 17-18 17H46q-18 0-18-18z" fill={P.w} /><path d="M28 134h174q-1 14-17 14H46q-17 0-18-14z" fill={P.c} /><path d="M4 86h20M0 104h22M8 122h12" stroke={P.c} strokeWidth="5" strokeLinecap="round" /><path d="M20 160h192" stroke={P.c} strokeWidth="4" strokeLinecap="round" /></svg>
)
export const ArteNutricao = ({ className }: Q) => (
  <svg viewBox="0 0 230 180" className={className} aria-hidden><Fundo /><path d="M50 92h134q-3 58-67 58T50 92z" fill={P.m} /><path d="M62 104q8 30 34 36" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".45" /><path d="M66 92q-6-26 16-30 6-20 26-14 14-14 28 2 24-6 26 16 14 6 8 26z" fill="#8fd3bf" /><circle cx="96" cy="78" r="13" fill={P.r} /><circle cx="132" cy="72" r="15" fill="#f8c97e" /><circle cx="132" cy="72" r="6" fill="#fff" opacity=".7" /><path d="M112 90q4-14 18-10" stroke={P.e} strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M200 60v98M192 60v18q0 9 8 9t8-9V60" stroke={P.e} strokeWidth="6" fill="none" strokeLinecap="round" /><path d="M20 160h196" stroke={P.c} strokeWidth="4" strokeLinecap="round" /></svg>
)
