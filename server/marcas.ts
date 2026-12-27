import type { Alimento } from '../shared/tipos.ts'
import type { Banco } from './banco.ts'
import { todos } from './banco.ts'
import { normalizar } from './busca.ts'

/** Produtos industrializados: Open Food Facts (dados abertos, licença ODbL). Consulta só quando a pessoa pede e guarda em cache. */
const HOST = 'https://world.openfoodfacts.org'
const CAMPOS = 'code,product_name,product_name_pt,brands,nutriments,serving_size,serving_quantity'
const VALIDADE = 30 * 86_400_000
interface Produto {
  code?: string; product_name?: string; product_name_pt?: string; brands?: string | string[]
  serving_size?: string; serving_quantity?: number | string; nutriments?: Record<string, number | string>
}

export function converter(p: Produto): Alimento | null {
  const n = p.nutriments ?? {}
  const v = (k: string) => { const x = Number(n[k + '_100g']); return Number.isFinite(x) && x >= 0 ? Math.round(x * 10) / 10 : undefined }
  const nome = (p.product_name_pt || p.product_name || '').trim()
  const kj = v('energy-kj') ?? v('energy')
  const kcal = v('energy-kcal') ?? (kj === undefined ? undefined : Math.round(kj / 4.184))
  const [pr, c, g] = [v('proteins'), v('carbohydrates'), v('fat')]
  if (!p.code || !/^\d{6,14}$/.test(p.code) || !nome || kcal === undefined || kcal > 950 || pr === undefined || c === undefined || g === undefined || pr + c + g > 105) return null
  // cadastro comunitário: descarta quando as calorias não batem com os macros
  if (Math.abs(pr * 4 + c * 4 + g * 9 - kcal) > Math.max(40, kcal * 0.35)) return null
  const q = Number(p.serving_quantity)
  const marca = (Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0])?.trim().slice(0, 60)
  return {
    id: 'off:' + p.code, nome: nome.slice(0, 120), marca, fonte: 'Open Food Facts', categoria: 'Produtos de marca',
    kcal, p: pr, c, g, f: v('fiber') ?? 0, porcoes: q > 0 && q < 2000 ? [['Porção', Math.round(q * 10) / 10]] : [],
  }
}
export class MarcasIndisponivel extends Error {}

export async function buscarMarcas(db: Banco, texto: string, buscar: typeof fetch = fetch): Promise<Alimento[]> {
  const termo = normalizar(texto)
  const cache = (await todos<{ dados: string; criado: number }>(db, 'SELECT dados, criado FROM cache_marcas WHERE termo=?', [termo]))[0]
  if (cache && Date.now() - cache.criado < VALIDADE) return JSON.parse(cache.dados)
  const codigo = /^\d{8,14}$/.test(termo.replaceAll(' ', '')) ? termo.replaceAll(' ', '') : null
  const url = codigo ? `${HOST}/api/v2/product/${codigo}.json?fields=${CAMPOS}`
    : `${HOST}/cgi/search.pl?${new URLSearchParams({ search_terms: texto, search_simple: '1', action: 'process', json: '1', page_size: '30', cc: 'br', lc: 'pt', fields: CAMPOS })}`
  let lista: Alimento[]
  try {
    const chamar = () => buscar(url, { signal: AbortSignal.timeout(9000), headers: { 'User-Agent': 'TrackHealth/1.0 (uso pessoal)' } })
    let r = await chamar()
    // o serviço alterna 200 e 503 quando está cheio: insiste mais duas vezes, com intervalo
    for (const ms of [1200, 2500]) { if (r.status !== 503) break; await new Promise(f => setTimeout(f, ms)); r = await chamar() }
    if (!r.ok && !(codigo && r.status === 404)) throw new Error('HTTP ' + r.status)
    const j = await r.json() as { product?: Produto; products?: Produto[] }
    lista = (codigo ? [j.product ?? {}] : j.products ?? []).map(converter).filter(x => x !== null)
  } catch (e) {
    if (cache) return JSON.parse(cache.dados)
    throw new MarcasIndisponivel(String(e))
  }
  if (lista.length) await db.execute({ sql: 'INSERT OR REPLACE INTO cache_marcas VALUES (?,?,?)', args: [termo, JSON.stringify(lista), Date.now()] })
  return lista
}
