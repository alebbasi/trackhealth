import initSqlJs from 'sql.js/dist/sql-asm-memory-growth.js'
import type { Database } from 'sql.js'
import { abrirBanco, atualizarFicha, todos, type Banco } from '../server/banco'
import { criarApp } from '../server/app'
import { criarCliente, usarCliente } from './trocas/libsql'
import { carregarAlimentos } from './trocas/node'

/**
 * Cada dia é um documento; perfil/metas/agenda, exercícios e alimentos próprios ficam em outros três.
 * O SQLite em memória é refeito a partir deles, e só o que mudou é enviado.
 */
type Doc = Record<string, any[]>
const DO_DIA = ['registros', 'series', 'cardios', 'agua', 'consumo'], BASE = ['perfil', 'metas', 'agenda', 'config']
const canon = (x: any): string => Array.isArray(x) ? `[${x.map(canon).join()}]`
  : x && typeof x === 'object' ? `{${Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join()}}` : JSON.stringify(x)
const espera = (ms: number) => new Promise(f => setTimeout(f, ms))
const prazo = <T,>(p: Promise<T>, ms: number) => Promise.race([p, espera(ms).then(() => { throw new Error('demorou') })])

let sqlite: Database, banco: Banco, app: any, colecao: any = null
const salvo = new Map<string, string>(), enviando = new Set<string>()
export const estado = { guardando: false }

async function exportar() {
  const m = new Map<string, Doc>()
  const base: Doc = {}
  for (const t of BASE) base[t] = await todos(banco, `SELECT * FROM ${t}`)
  m.set('base', base)
  for (const t of ['exercicios', 'alimentos']) { const l = await todos<any>(banco, `SELECT * FROM ${t}`); if (l.length) m.set(t, { [t]: l }) }
  for (const t of DO_DIA) for (const l of await todos<any>(banco, `SELECT * FROM ${t}`)) {
    const k = 'dia-' + l.data
    if (!m.has(k)) m.set(k, {})
    ;(m.get(k)![t] ??= []).push(l)
  }
  return m
}
async function aplicar(id: string, d: Doc | null) {
  const dia = id.startsWith('dia-') ? id.slice(4) : null
  if (!d && !dia) return
  const tabelas = dia ? DO_DIA : id === 'base' ? BASE : ['exercicios', 'alimentos'].includes(id) ? [id] : [], c: any[] = []
  for (const t of tabelas) {
    c.push(dia ? { sql: `DELETE FROM ${t} WHERE data=?`, args: [dia] } : `DELETE FROM ${t}`)
    const colunas = (await todos<{ name: string }>(banco, `PRAGMA table_info(${t})`)).map(x => x.name)
    for (const l of d?.[t] ?? []) c.push({ sql: `INSERT OR REPLACE INTO ${t} (${colunas.join()}) VALUES (${colunas.map(() => '?').join()})`, args: colunas.map(k => l[k] ?? (t === 'exercicios' && k === 'series' ? 3 : null)) })
  }
  await banco.batch(c, 'write')
}
async function tentar(f: () => Promise<unknown>) {
  for (let i = 0; ; i++) {
    try { return await prazo(f(), 15_000) }
    catch (e: any) { if (i > 2 || !['unavailable', 'resource_exhausted'].includes(e?.code)) throw e; await espera(400 * 2 ** i + Math.random() * 300) }
  }
}
async function enviar() {
  if (!colecao) return
  const agora = await exportar()
  for (const id of new Set([...agora.keys(), ...salvo.keys()])) {
    const d = agora.get(id), c = d && canon(d)
    if (c === salvo.get(id)) continue
    enviando.add(id)
    try {
      await tentar(() => d ? colecao.doc(id).set(d) : colecao.doc(id).delete())
      if (c) salvo.set(id, c); else salvo.delete(id)
    } finally { enviando.delete(id) }
  }
}

let fila: Promise<unknown> = Promise.resolve()
const emOrdem = <T,>(f: () => Promise<T>): Promise<T> => { const r = fila.then(f, f); fila = r.catch(() => {}); return r }

/** Recebe o estado guardado (na abertura e quando outro aparelho grava). */
const receber = (snap: any) => emOrdem(async () => {
  let mudou = false
  const vistos = new Set<string>()
  for (const x of snap.docs) {
    vistos.add(x.id)
    const d = x.data(), c = canon(d)
    if (c === salvo.get(x.id)) continue
    await aplicar(x.id, d); salvo.set(x.id, c); mudou = true
  }
  if (!snap.metadata.fromCache) for (const id of [...salvo.keys()]) if (id.startsWith('dia-') && !vistos.has(id)) { await aplicar(id, null); salvo.delete(id); mudou = true }
  if (mudou) { await atualizarFicha(banco); app = await criarApp(banco) } // o que está guardado pode ser da ficha antiga
  return mudou
})

export async function iniciar(aoMudar: () => void) {
  await carregarAlimentos()
  sqlite = new (await initSqlJs()).Database()
  usarCliente(criarCliente(sqlite))
  banco = await abrirBanco('memoria')
  app = await criarApp(banco)
  for (const [id, d] of await exportar()) salvo.set(id, canon(d)) // o plano inicial só é gravado depois que algo mudar

  const claude = (window as any).claude
  if (!claude?.use) return
  const [db, user] = await prazo(Promise.all([claude.use('db'), claude.use('user')]), 20_000), id = await user?.id()
  if (!db || !id) return
  colecao = db.collection('data/users/' + id)
  await prazo(new Promise<void>((pronto, falhou) => {
    let aberto = false
    colecao.onSnapshot(async (s: any) => {
      if (s.metadata.hasPendingWrites || enviando.size) return
      if (!aberto && s.metadata.fromCache) return // só abre com a versão confirmada
      try {
        const mudou = await receber(s)
        if (!aberto) { aberto = true; pronto() } else if (mudou) aoMudar()
      } catch (e) { if (aberto) console.error(e); else falhou(e) }
    }, (e: any) => { if (aberto) { estado.guardando = false; aoMudar() } else falhou(e) })
  }), 25_000)
  estado.guardando = true
}

export async function pedir(url: string, o: RequestInit = {}) {
  const metodo = o.method ?? 'GET', corpo = o.body ? JSON.parse(o.body as string) : undefined
  const r = await emOrdem(async () => {
    const r = await app.chamar(metodo, url, corpo)
    if (metodo !== 'GET' && r.status < 400) await enviar() // falhou: o app mantém na fila e repete
    return r
  })
  return new Response(JSON.stringify(r.corpo ?? null), { status: r.status, headers: { 'Content-Type': 'application/json' } })
}
