export type Local = 'academia' | 'casa'
export type Treino = 'A' | 'B' | 'C' | 'D'
export type TipoExercicio = 'carga' | 'corporal' | 'tempo'
export type Refeicao = 'cafe' | 'almoco' | 'lanche' | 'jantar' | 'extra'
export type Intensidade = 'leve' | 'moderada' | 'alta'

export interface Macros { kcal: number; p: number; c: number; g: number; f: number }

export interface Exercicio {
  id: string; local: Local; treino: Treino; nome: string; comoFazer: string; musculo: string
  tipo: TipoExercicio; porLado: boolean; halteres: boolean
  series: number; repsMin: number; repsMax: number; ordem: number
}
export interface Serie { reps: number; kg: number; segundos: number }
export interface Registro {
  exercicioId: string; nome: string; musculo: string; tipo: TipoExercicio
  fator: number; feito: boolean; series: Serie[]
}
export interface Sessao { data: string; local: Local; treino: Treino; registros: Registro[] }

export interface Metas extends Macros {
  aguaMl: number; diasAno: number; pesoKg: number; baseKcal: number
  volumeKg: number | null; cardioMin: number
}
export interface Perfil { nome: string; idade: number; alturaCm: number; pesoKg: number; fator: number }

export interface Cardio { id: string; data: string; tipo: string; minutos: number; intensidade: Intensidade; kcal: number }

export interface Alimento extends Macros {
  id: string; nome: string; marca?: string; fonte: string; categoria: string
  porcoes: [string, number][]; prio?: number
}
export interface Consumo extends Macros {
  id: string; data: string; refeicao: Refeicao; alimentoId: string; nome: string; gramas: number; porcao: string
}

export interface DiaResumo extends Macros {
  data: string; itens: number; aguaMl: number; base: number; gastoTreino: number; gastoCardio: number
  gasto: number; volume: number; treinou: boolean; atividades: string[]
}
export interface VolumeMusculo { musculo: string; kg: number; reps: number; segundos: number }
export interface SeriesMusculo { musculo: string; feitas: number; meta: number }
export interface TopAlimento extends Macros { nome: string; alimentoId: string; gramas: number; vezes: number }
export interface Troca { de: string; para: string; economia: string; detalhe: string }
export interface Dica {
  id: string; tipo: 'excesso' | 'falta' | 'cuidado' | 'ok'; macro: keyof Macros | 'agua'
  titulo: string; texto: string; culpados: { nome: string; valor: number; pct: number }[]
  trocas: Troca[]; rotina: string[]
}
export interface ResumoAno {
  ano: number; dias: number; meta: number; pct: number; faltam: number; comecou: boolean; diasAteComecar: number
  ritmoAtual: number; ritmoNecessario: number; projecao: number; porMes: number[]; antes: number
}
export interface Resumo {
  semana: string; hoje: string; metas: Metas; dias: DiaResumo[]
  media: Macros; diasComRegistro: number; mediaGasta: number; saldoMedio: number | null
  musculos: VolumeMusculo[]; volume: number; metaVolume: number | null; semanasReferencia: number
  seriesMusculo: SeriesMusculo[]
  historicoVolume: { semana: string; kg: number }[]
  top: TopAlimento[]; dicas: Dica[]; ano: ResumoAno; cardioMin: number; nome: string
  planejados: Record<Treino, string>
}
