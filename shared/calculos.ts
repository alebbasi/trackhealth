import { SECUNDARIOS } from './plano.ts'
import type { Intensidade, Macros, Perfil, Registro, Serie, TipoExercicio, VolumeMusculo } from './tipos.ts'

/* ---------- treino ---------- */
/** "Por lado" conta os dois lados; com halteres a pessoa digita o peso de um. */
export const fatorDe = (e: { porLado: boolean; halteres: boolean }) => (e.porLado ? 2 : 1) * (e.halteres ? 2 : 1)
export const volumeSeries = (tipo: TipoExercicio, fator: number, series: Serie[]) =>
  tipo === 'tempo' ? 0 : series.reduce((t, s) => t + s.reps * s.kg * fator, 0)
export const volumeRegistro = (r: Registro) => (r.feito ? volumeSeries(r.tipo, r.fator, r.series) : 0)

export function volumePorMusculo(registros: Registro[]): VolumeMusculo[] {
  const m = new Map<string, VolumeMusculo>()
  for (const r of registros) {
    if (!r.feito) continue
    const v = m.get(r.musculo) ?? { musculo: r.musculo, kg: 0, reps: 0, segundos: 0 }
    v.kg += volumeRegistro(r)
    for (const s of r.series) {
      if (r.tipo === 'tempo') v.segundos += s.segundos
      else if (s.kg === 0) v.reps += s.reps * (r.fator > 1 ? 2 : 1)
    }
    m.set(r.musculo, v)
  }
  return [...m.values()].sort((a, b) => b.kg - a.kg || b.reps - a.reps || b.segundos - a.segundos)
}

/** Séries por músculo: 1 no principal, meia em cada secundário. */
export function seriesPorMusculo(l: { id: string; musculo: string; series: number }[]) {
  const m = new Map<string, number>(), somar = (k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n)
  for (const e of l) {
    somar(e.musculo, e.series)
    for (const s of SECUNDARIOS[e.id] ?? []) if (s !== e.musculo) somar(s, e.series / 2)
  }
  return m
}
/** Séries previstas de um exercício: 2 nas semanas 1 e 2, depois as da ficha. */
export const seriesPrevistas = (e: { series: number }, inicio: boolean) => (inicio ? Math.min(2, e.series) : e.series)

/* ---------- energia ---------- */
/** Mifflin-St Jeor, fórmula feminina. */
export const tmb = (p: Pick<Perfil, 'pesoKg' | 'alturaCm' | 'idade'>) => 10 * p.pesoKg + 6.25 * p.alturaCm - 5 * p.idade - 161
export const gastoBase = (p: Perfil) => Math.round(tmb(p) * p.fator)

export const CARDIOS: { id: string; nome: string; grupo: 'plano' | 'outros' | 'fora'; met: [number, number, number] }[] = [
  { id: 'caminhada', nome: 'Caminhada', grupo: 'plano', met: [2.8, 3.5, 5] },
  { id: 'esteira', nome: 'Esteira (caminhada)', grupo: 'plano', met: [3, 3.8, 5.3] },
  { id: 'bicicleta', nome: 'Bicicleta ergométrica', grupo: 'plano', met: [3.5, 6, 8.8] },
  { id: 'eliptico', nome: 'Elíptico', grupo: 'plano', met: [4, 5, 7] },
  { id: 'marcha', nome: 'Marcha parada com passos laterais', grupo: 'plano', met: [2.8, 3.5, 4.5] },
  { id: 'bike-rua', nome: 'Bicicleta na rua', grupo: 'outros', met: [4, 6.8, 10] },
  { id: 'escada', nome: 'Escada', grupo: 'outros', met: [4, 6.5, 9] },
  { id: 'natacao', nome: 'Natação', grupo: 'outros', met: [4.5, 5.8, 9.8] },
  { id: 'hidro', nome: 'Hidroginástica', grupo: 'outros', met: [2.5, 4, 5.5] },
  { id: 'danca', nome: 'Dança', grupo: 'outros', met: [3, 5, 7.3] },
  { id: 'remo', nome: 'Remo ergométrico', grupo: 'outros', met: [3.5, 7, 8.5] },
  { id: 'corrida', nome: 'Corrida', grupo: 'outros', met: [6, 8.3, 10] },
  { id: 'corda', nome: 'Pular corda', grupo: 'fora', met: [8.8, 11.8, 12.3] },
  { id: 'hiit', nome: 'HIIT', grupo: 'fora', met: [5, 8, 10] },
]
export const INTENSIDADES: { id: Intensidade; nome: string; dica: string }[] = [
  { id: 'leve', nome: 'Leve', dica: 'Dá para conversar normalmente.' },
  { id: 'moderada', nome: 'Moderada', dica: 'Ainda dá para falar frases curtas. É o ritmo do seu plano.' },
  { id: 'alta', nome: 'Alta', dica: 'Só dá para falar poucas palavras.' },
]
/** Gasto líquido (MET − 1), porque o gasto base do dia já inclui o repouso. */
export function kcalCardio(tipo: string, intensidade: Intensidade, minutos: number, pesoKg: number) {
  const c = CARDIOS.find(x => x.id === tipo) ?? CARDIOS[0]
  const met = c.met[INTENSIDADES.findIndex(i => i.id === intensidade)] ?? c.met[1]
  return Math.round((met - 1) * pesoKg * minutos / 60)
}
/** 40 min de força a 3,5 MET, proporcional aos exercícios concluídos. */
export const kcalForca = (feitos: number, total: number, pesoKg: number) =>
  total ? Math.round(2.5 * pesoKg * (40 / 60) * Math.min(1, feitos / total)) : 0

/* ---------- nutrição ---------- */
export const ZERO: Macros = { kcal: 0, p: 0, c: 0, g: 0, f: 0 }
export const CHAVES = ['kcal', 'p', 'c', 'g', 'f'] as const
export const escalar = (m: Macros, gramas: number): Macros => {
  const x = (v: number) => Math.round(v * gramas) / 100
  return { kcal: x(m.kcal), p: x(m.p), c: x(m.c), g: x(m.g), f: x(m.f) }
}
export const somarMacros = (l: Macros[]): Macros =>
  l.reduce<Macros>((t, m) => ({ kcal: t.kcal + m.kcal, p: t.p + m.p, c: t.c + m.c, g: t.g + m.g, f: t.f + m.f }), ZERO)
export const dividir = (m: Macros, n: number): Macros =>
  n ? { kcal: m.kcal / n, p: m.p / n, c: m.c / n, g: m.g / n, f: m.f / n } : ZERO
export const NOMES: Record<keyof Macros, string> = { kcal: 'Calorias', p: 'Proteína', c: 'Carboidrato', g: 'Gordura', f: 'Fibras' }

/* ---------- apresentação ---------- */
export const fmt = (n: number, casas = 0) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
export const litros = (ml: number) => (ml / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' L'
