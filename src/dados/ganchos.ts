import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState } from 'react'
import { CARDIOS, escalar, fatorDe, kcalCardio } from '@shared/calculos'
import { hojeLocal, inicioSemana } from '@shared/datas'
import type { Alimento, Cardio, Consumo, Exercicio, Local, Metas, Perfil, Refeicao, Registro, Resumo, Serie, Sessao, Treino } from '@shared/tipos'
import { cliente, gravar, ler } from './api'

/* dia escolhido vale para todas as telas */
export const DiaCtx = createContext<{ dia: string; hoje: string; mudar: (d: string) => void }>(null!)
export const useDia = () => useContext(DiaCtx)
export function useHoje() {
  const [h, setH] = useState(() => hojeLocal())
  useEffect(() => {
    const f = () => setH(hojeLocal()), t = setInterval(f, 30_000)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
  }, [])
  return h
}

export interface DadosTreino {
  semana: string; exercicios: Exercicio[]; sessoes: Sessao[]; outras: { data: string; local: Local; treino: Treino }[]
  planejados: Record<Treino, string>; semanasIniciais: boolean; ultimas: Record<string, { data: string; series: Serie[] }>; metaVolume: number | null
}
export interface DadosConsumo { itens: Consumo[]; metas: Metas }
export interface DadosCardio { itens: Cardio[]; metas: Metas }
export interface Ajustes { perfil: Perfil; metas: Metas; dias: Record<Treino, number> }

export const useResumo = (dia: string, hoje: string) => {
  const s = inicioSemana(dia)
  return useQuery({ queryKey: ['resumo', s, hoje], queryFn: ({ signal }) => ler<Resumo>(`/resumo?semana=${s}&hoje=${hoje}`, signal), placeholderData: keepPreviousData })
}
export const useTreinos = (local: Local, dia: string) => {
  const s = inicioSemana(dia)
  return useQuery({ queryKey: ['treinos', local, s], queryFn: ({ signal }) => ler<DadosTreino>(`/treinos?local=${local}&semana=${s}`, signal) })
}
export const useConsumo = (dia: string) => useQuery({ queryKey: ['consumo', dia], queryFn: ({ signal }) => ler<DadosConsumo>(`/consumo?data=${dia}`, signal) })
export const useCardio = (dia: string) => {
  const s = inicioSemana(dia)
  return useQuery({ queryKey: ['cardio', s], queryFn: ({ signal }) => ler<DadosCardio>(`/cardio?semana=${s}`, signal) })
}
export const useAjustes = (hoje: string) => useQuery({ queryKey: ['ajustes', hoje], queryFn: ({ signal }) => ler<Ajustes>(`/ajustes?hoje=${hoje}`, signal) })
export const useRecentes = (r: Refeicao) => useQuery({ queryKey: ['recentes', r], queryFn: ({ signal }) => ler<{ alimento: Alimento; gramas: number }[]>(`/alimentos/recentes?refeicao=${r}`, signal) })

/* ---------- gravações otimistas ---------- */
export function salvarAgua(data: string, ml: number) {
  gravar('PUT', '/agua', { data, ml }, 'agua:' + data)
  cliente.setQueriesData<Resumo>({ queryKey: ['resumo'] }, r => r && { ...r, dias: r.dias.map(d => d.data === data ? { ...d, aguaMl: ml } : d) })
}
export function salvarRegistro(local: Local, treino: Treino, data: string, e: Exercicio, series: Serie[], feito: boolean) {
  gravar('PUT', '/treinos/registro', { data, local, treino, exercicioId: e.id, feito, series }, `reg:${data}:${local}:${treino}:${e.id}`)
  cliente.setQueryData<DadosTreino>(['treinos', local, inicioSemana(data)], d => {
    if (!d) return d
    const antes = d.sessoes.find(s => s.data === data && s.treino === treino)
    const velho = antes?.registros.find(r => r.exercicioId === e.id)
    const novo: Registro = velho ? { ...velho, series, feito } : { exercicioId: e.id, nome: e.nome, musculo: e.musculo, tipo: e.tipo, fator: fatorDe(e), feito, series }
    const sessao: Sessao = { data, local, treino, registros: [...(antes?.registros.filter(r => r.exercicioId !== e.id) ?? []), novo] }
    return { ...d, sessoes: [...d.sessoes.filter(s => s !== antes), sessao] }
  })
}
export function adicionarConsumo(data: string, refeicao: Refeicao, l: { alimento: Alimento; gramas: number; porcao: string }[]) {
  const itens = l.map(x => ({ id: crypto.randomUUID(), data, refeicao, alimentoId: x.alimento.id, nome: x.alimento.nome, gramas: x.gramas, porcao: x.porcao, ...escalar(x.alimento, x.gramas) }))
  gravar('POST', '/consumo', itens.map(({ id, alimentoId, gramas, porcao }) => ({ id, data, refeicao, alimentoId, gramas, porcao })))
  cliente.setQueryData<DadosConsumo>(['consumo', data], d => d && { ...d, itens: [...d.itens, ...itens] })
}
export function editarConsumo(x: Consumo, gramas: number, porcao: string, refeicao: Refeicao) {
  gravar('PUT', '/consumo/' + x.id, { gramas, porcao, refeicao }, 'cons:' + x.id)
  const k = gramas / x.gramas
  cliente.setQueryData<DadosConsumo>(['consumo', x.data], d => d && { ...d, itens: d.itens.map(i => i.id === x.id ? { ...i, gramas, porcao, refeicao, kcal: i.kcal * k, p: i.p * k, c: i.c * k, g: i.g * k, f: i.f * k } : i) })
}
export function removerConsumo(x: Consumo) {
  gravar('DELETE', '/consumo/' + x.id, undefined, 'cons:' + x.id)
  cliente.setQueryData<DadosConsumo>(['consumo', x.data], d => d && { ...d, itens: d.itens.filter(i => i.id !== x.id) })
}
export function adicionarCardio(c: Omit<Cardio, 'id' | 'kcal'>, pesoKg: number) {
  const id = crypto.randomUUID()
  gravar('POST', '/cardio', { id, ...c })
  cliente.setQueryData<DadosCardio>(['cardio', inicioSemana(c.data)], d => d && { ...d, itens: [{ ...c, id, kcal: kcalCardio(c.tipo, c.intensidade, c.minutos, pesoKg) }, ...d.itens] })
}
export function removerCardio(c: Cardio) {
  gravar('DELETE', '/cardio/' + c.id)
  cliente.setQueryData<DadosCardio>(['cardio', inicioSemana(c.data)], d => d && { ...d, itens: d.itens.filter(i => i.id !== c.id) })
}
export const nomeCardio = (id: string) => CARDIOS.find(c => c.id === id)?.nome ?? id
