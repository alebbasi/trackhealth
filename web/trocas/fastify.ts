/** Roda as rotas de server/app.ts dentro da página: só o pedaço do Fastify que elas usam. */
type Tratador = (q: any, r: any) => unknown
export type FastifyInstance = any

class Resposta {
  status = 200; corpo: unknown; enviada = false
  code(n: number) { this.status = n; return this }
  header() { return this }
  send(c: unknown) { this.corpo = c; this.enviada = true; return this }
}
export default function Fastify() {
  const rotas: { metodo: string; partes: string[]; f: Tratador }[] = []
  let erro: (e: any, q: any, r: any) => unknown = e => { throw e }
  const rota = (metodo: string) => (url: string, a: unknown, b?: Tratador) => { rotas.push({ metodo, partes: url.split('/'), f: (b ?? a) as Tratador }) }
  const app = {
    log: { error: (e: unknown) => console.error(e) },
    get: rota('GET'), post: rota('POST'), put: rota('PUT'), delete: rota('DELETE'),
    register: async () => {}, addHook: () => {}, setNotFoundHandler: () => {},
    setErrorHandler: (f: typeof erro) => { erro = f },
    async chamar(metodo: string, url: string, body?: unknown) {
      const [caminho, busca = ''] = url.split('?'), p = caminho.split('/'), r = new Resposta()
      const candidatas = rotas.filter(x => x.metodo === metodo && x.partes.length === p.length && x.partes.every((s, i) => s[0] === ':' || s === p[i]))
      const alvo = candidatas.sort((a, b) => a.partes.filter(s => s[0] === ':').length - b.partes.filter(s => s[0] === ':').length)[0]
      if (!alvo) return { status: 404, corpo: { erro: 'Rota não encontrada.' } }
      const params = Object.fromEntries(alvo.partes.flatMap((s, i) => s[0] === ':' ? [[s.slice(1), decodeURIComponent(p[i])]] : []))
      const q = { url, params, query: Object.fromEntries(new URLSearchParams(busca)), body }
      let v: unknown
      try { v = await alvo.f(q, r) } catch (e) { v = await erro(e, q, r) }
      return { status: r.status, corpo: r.enviada ? r.corpo : v }
    },
  }
  return app
}
