/** Substitutos dos módulos do Node usados pela API. */
import urlAlimentos from '../../server/data/alimentos.json?url'

let alimentos = '[]'
export async function carregarAlimentos() {
  const r = await fetch(urlAlimentos)
  if (!r.ok) throw new Error('A base de alimentos não carregou.')
  alimentos = await r.text()
}
export const readFileSync = (..._a: unknown[]) => alimentos
export const existsSync = (..._a: unknown[]) => false
export const mkdirSync = (..._a: unknown[]) => undefined
export const resolve = (...a: string[]) => a.join('/')
export const dirname = (s: string) => s
export const randomUUID = () => crypto.randomUUID()
