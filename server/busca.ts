import { readFileSync } from 'node:fs'
import type { Alimento } from '../shared/tipos.ts'

/** Índice de busca em memória: tolera falta de acento, ordem trocada, plural, sinônimos e erros de digitação. */
export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'a', 'o', 'em', 'ao', 'no', 'na', 'um', 'uma', 'ou', 'para'])
const singular = (t: string) => t.length < 4 ? t
  : t.endsWith('oes') || t.endsWith('aes') ? t.slice(0, -3) + 'ao'
  : t.endsWith('ns') ? t.slice(0, -2) + 'm'
  : t.endsWith('res') || t.endsWith('zes') ? t.slice(0, -2)
  : t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t
/** cozida = cozido, assada = assado, crua = cru */
const genero = (t: string) => t === 'crua' ? 'cru' : t === 'frita' ? 'frito' : t.length > 5 && /(id|ad)a$/.test(t) ? t.slice(0, -1) + 'o' : t
export const tokens = (s: string) => normalizar(s).split(' ').filter(t => t && !VAZIAS.has(t)).map(t => genero(singular(t)))

const GRUPOS = [
  ['mussarela', 'mozarela', 'muzzarella', 'mucarela'], ['mandioca', 'aipim', 'macaxeira'], ['abobora', 'jerimum'],
  ['tangerina', 'mexerica', 'bergamota', 'mimosa'], ['mandioquinha', 'baroa', 'batata baroa'], ['pao frances', 'pao de sal', 'cacetinho', 'paozinho'],
  ['strogonoff', 'estrogonofe', 'strogonofe'], ['hamburguer', 'burger'], ['refrigerante cola', 'coca cola', 'coca', 'pepsi'], ['refrigerante guarana', 'guarana antarctica', 'guarana'],
  ['leite desnatado', 'leite magro'], ['ervilha', 'petit pois'], ['castanha para', 'castanha brasil'], ['biscoito', 'bolacha'], ['pipoca', 'popcorn'],
  ['whey', 'proteina po'], ['ovo cozido', 'ovo mexido'], ['couve', 'couve manteiga'], ['peito frango', 'file frango'], ['carne moida', 'boi moido'], ['cuscuz', 'cuscus'],
  ['misto quente', 'sanduiche presunto queijo'], ['iogurte', 'yogurte', 'yogurt'], ['noz', 'nozes'],
].map(g => g.map(x => tokens(x)))

/** Distância de Damerau-Levenshtein com parada antecipada. */
export function distancia(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let pp: number[] = [], p = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let menor = i
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1)
      c.push(v); if (v < menor) menor = v
    }
    if (menor > max) return max + 1
    pp = p; p = c
  }
  return p[b.length]
}

interface Doc { a: Alimento; t: string[] }
export class IndiceAlimentos {
  private docs = new Map<string, Doc>()
  /** vocabulário: palavra -> ids dos alimentos */
  private vocab = new Map<string, Set<string>>()
  private uso = new Map<string, number>()

  constructor(lista: Alimento[] = []) { lista.forEach(a => this.incluir(a)) }
  static padrao() {
    return new IndiceAlimentos(JSON.parse(readFileSync(new URL('./data/alimentos.json', import.meta.url), 'utf8')))
  }
  get tamanho() { return this.docs.size }
  obter(id: string) { return this.docs.get(id)?.a }
  incluir(a: Alimento) {
    this.remover(a.id)
    const t = tokens(a.nome + ' ' + (a.marca ?? ''))
    this.docs.set(a.id, { a, t })
    for (const x of new Set(t)) (this.vocab.get(x) ?? this.vocab.set(x, new Set()).get(x)!).add(a.id)
  }
  remover(id: string) {
    const d = this.docs.get(id)
    if (!d) return
    for (const x of d.t) { const s = this.vocab.get(x); s?.delete(id); if (s && !s.size) this.vocab.delete(x) }
    this.docs.delete(id)
  }
  contarUso(id: string, n = 1) { this.uso.set(id, (this.uso.get(id) ?? 0) + n) }

  /** Palavras do vocabulário que casam com o termo, com qualidade de 0 a 1. */
  private casar(q: string): Map<string, number> {
    const m = new Map<string, number>()
    for (const v of this.vocab.keys()) {
      if (v === q) m.set(v, 1)
      else if (v.startsWith(q)) m.set(v, 0.7 + 0.2 * q.length / v.length)
      else if (q.length >= 4 && v.includes(q)) m.set(v, 0.45)
    }
    if (![...m.values()].some(x => x >= 0.7) && q.length >= 4) {
      const max = q.length >= 8 ? 2 : 1
      for (const v of this.vocab.keys()) {
        if (m.has(v)) continue
        // compara também com o começo da palavra, para funcionar enquanto se digita
        const d = Math.min(distancia(q, v, max), v.length > q.length ? distancia(q, v.slice(0, q.length), max) : 99)
        if (d <= max) m.set(v, 0.6 - 0.15 * d)
      }
    }
    return m
  }
  private consulta(ts: string[]): Map<string, number> {
    let pontos: Map<string, number> | null = null
    for (const t of ts) {
      const deste = new Map<string, number>()
      for (const [v, q] of this.casar(t)) for (const id of this.vocab.get(v)!) if ((deste.get(id) ?? 0) < q) deste.set(id, q)
      if (!pontos) pontos = deste
      else for (const [id, s] of pontos) { const d = deste.get(id); if (d === undefined) pontos.delete(id); else pontos.set(id, s + d) }
    }
    pontos ??= new Map()
    for (const [id, s] of pontos) pontos.set(id, s / ts.length)
    return pontos
  }
  buscar(texto: string, limite = 25): Alimento[] {
    const ts = tokens(texto)
    if (!ts.length) return []
    const variantes = [ts]
    for (const g of GRUPOS) for (const s of g) {
      const i = ts.findIndex((_, k) => s.every((x, j) => ts[k + j] === x))
      if (i >= 0) for (const o of g) if (o !== s) variantes.push([...ts.slice(0, i), ...o, ...ts.slice(i + s.length)])
    }
    const final = new Map<string, number>()
    variantes.forEach((v, n) => {
      for (const [id, s] of this.consulta(v)) {
        const { a, t } = this.docs.get(id)!
        let p = s * 10 - (n ? 0.6 : 0)
        if (t[0] === v[0]) p += 2.2
        else if (t[0]?.startsWith(v[0])) p += 1.4
        if (t.length === v.length && s === 1) p += 1.5
        p += (a.prio ?? 0) * 0.9 - Math.min(2, t.length * 0.18)
        if (a.fonte === 'Meu alimento') p += 2
        p += Math.min(3, Math.log2(1 + (this.uso.get(id) ?? 0)))
        if (p > (final.get(id) ?? -1)) final.set(id, p)
      }
    })
    return [...final].sort((x, y) => y[1] - x[1] || this.docs.get(x[0])!.a.nome.length - this.docs.get(y[0])!.a.nome.length)
      .slice(0, limite).map(([id]) => this.docs.get(id)!.a)
  }
}
