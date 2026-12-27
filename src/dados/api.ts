import { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { avisar } from '../ui/avisos'
import { guarda } from './ambiente'

export const rede = { fetch: (u: string, o?: RequestInit): Promise<Response> => fetch(u, o) }

export const cliente = new QueryClient({
  defaultOptions: { queries: { staleTime: 0, gcTime: 7 * 86_400_000, networkMode: 'always', retry: (n, e) => n < 2 && e instanceof SemRede } },
})
export class SemRede extends Error { constructor() { super('Sem conexão. Tente de novo quando a internet voltar.') } }
export class ErroApi extends Error { constructor(public status: number, m: string) { super(m) } }

async function pedir<T>(metodo: string, url: string, corpo?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response
  try {
    r = await rede.fetch('/api' + url, { method: metodo, signal, credentials: 'same-origin', ...(corpo === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }) })
  } catch (e) { if (signal?.aborted) throw e; throw new SemRede() }
  const j = await r.json().catch(() => null)
  if (r.ok && j !== null) return j as T
  if (r.status === 401 && !url.startsWith('/acesso')) cliente.invalidateQueries({ queryKey: ['acesso'] })
  if (!j?.erro && r.status >= 500) throw new SemRede() // proxy ou servidor fora do ar
  throw new ErroApi(r.status, j?.erro ?? 'Algo deu errado. Tente de novo.')
}

/* ---------- fila offline: toda gravação do dia a dia passa por aqui e é repetível sem duplicar ---------- */
interface Item { id: string; chave?: string; metodo: string; url: string; corpo?: unknown }
const CHAVE = 'th.fila'
let fila: Item[] = (() => { try { return JSON.parse(guarda.ler(CHAVE) ?? '[]') } catch { return [] } })()
let enviando: string | null = null, corrente: Promise<void> | null = null, espera: ReturnType<typeof setTimeout> | undefined
let estado = { pendentes: fila.length, semRede: false }
const ouvintes = new Set<() => void>()
const publicar = (semRede = estado.semRede) => {
  guarda.por(CHAVE, JSON.stringify(fila))
  estado = { pendentes: fila.length, semRede }
  ouvintes.forEach(f => f())
}
export const useSincronia = () => useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f) }, () => estado)

export function gravar(metodo: string, url: string, corpo?: unknown, chave?: string) {
  void cliente.cancelQueries() // uma leitura antiga não pode sobrescrever o que acabou de ser digitado
  const igual = chave && fila.find(x => x.chave === chave && x.id !== enviando)
  if (igual) Object.assign(igual, { metodo, url, corpo })
  else fila.push({ id: crypto.randomUUID(), chave, metodo, url, corpo })
  publicar()
  clearTimeout(espera)
  espera = setTimeout(() => void descarregar(), 350)
}
export function descarregar(): Promise<void> {
  return corrente ??= (async () => {
    let mudou = false
    while (fila.length) {
      const x = fila[0]
      enviando = x.id
      try { await pedir(x.metodo, x.url, x.corpo) }
      catch (e) {
        if (e instanceof SemRede || (e instanceof ErroApi && [401, 429, 500, 503].includes(e.status))) { publicar(e instanceof SemRede); break }
        avisar(e instanceof Error ? e.message : 'Um registro não pôde ser salvo.', { erro: true })
      }
      fila = fila.filter(y => y.id !== x.id)
      mudou = true
      publicar(false)
    }
    enviando = null
    if (mudou && !fila.length) void cliente.invalidateQueries({ predicate: q => q.queryKey[0] !== 'acesso' && q.queryKey[0] !== 'busca' })
  })().finally(() => { enviando = null; corrente = null })
}
export async function ler<T>(url: string, signal?: AbortSignal): Promise<T> {
  if (fila.length) { await descarregar(); if (fila.length) throw new SemRede() }
  const r = await pedir<T>('GET', url, undefined, signal)
  if (estado.semRede) publicar(false)
  return r
}
/** Ações que precisam da resposta na hora (cadastros, ajustes, mover treino). */
export async function agir<T = { ok: true }>(metodo: string, url: string, corpo?: unknown): Promise<T> {
  if (fila.length) await descarregar()
  const r = await pedir<T>(metodo, url, corpo)
  if (!url.startsWith('/acesso')) void cliente.invalidateQueries({ predicate: q => q.queryKey[0] !== 'acesso' })
  return r
}
export function esquecerTudo() { fila = []; publicar(false); cliente.clear(); guarda.tirar('th.cache'); guarda.tirar('th.logado') }
window.addEventListener('online', () => void descarregar())
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && fila.length) void descarregar() })
setInterval(() => { if (fila.length) void descarregar() }, 20_000)
if (fila.length) setTimeout(() => void descarregar(), 500)
