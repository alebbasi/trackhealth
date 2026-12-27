import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { config, gravarConfig, todos, type Banco } from './banco.ts'

const COOKIE = 'th_acesso', DIAS = 90
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
export function cifrar(senha: string, sal = randomBytes(16).toString('hex')) {
  return `${sal}:${scryptSync(senha, sal, 32).toString('hex')}`
}
const confere = (senha: string, guardada: string) => {
  const [sal, h] = guardada.split(':')
  return timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(senha, sal, 32))
}

export async function acesso(app: FastifyInstance, db: Banco) {
  const producao = process.env.NODE_ENV === 'production'
  const fixa = process.env.APP_PASSWORD ? cifrar(process.env.APP_PASSWORD) : null
  const senhaAtual = async () => fixa ?? (await config(db, 'senha'))
  if (producao && !(await senhaAtual())) throw new Error('Defina APP_PASSWORD antes de publicar o TrackHealth (veja .env.example).')

  const tentativas = new Map<string, { n: number; ate: number }>()
  const abrir = async (r: FastifyReply) => {
    const token = randomBytes(32).toString('base64url'), expira = Date.now() + DIAS * 86_400_000
    await db.batch([{ sql: 'DELETE FROM acessos WHERE expira < ?', args: [Date.now()] }, { sql: 'INSERT INTO acessos VALUES (?,?)', args: [sha(token), expira] }], 'write')
    r.setCookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', path: '/', secure: producao, maxAge: DIAS * 86_400 })
  }
  const logado = async (token?: string) =>
    !!token && (await todos(db, 'SELECT 1 FROM acessos WHERE hash=? AND expira>?', [sha(token), Date.now()])).length > 0
  const corpo = z.object({ senha: z.string().min(1).max(200) })

  app.get('/api/acesso', async q => ({ configurado: !!(await senhaAtual()), logado: await logado(q.cookies[COOKIE]) }))
  app.post('/api/acesso/criar', async (q, r) => {
    if (await senhaAtual()) return r.code(409).send({ erro: 'A senha já foi criada. Use a tela de entrada.' })
    const { senha } = corpo.parse(q.body)
    if (senha.length < 6) return r.code(400).send({ erro: 'Use pelo menos 6 caracteres.' })
    await gravarConfig(db, 'senha', cifrar(senha))
    await abrir(r)
    return { ok: true }
  })
  app.post('/api/acesso/entrar', async (q, r) => {
    const t = tentativas.get(q.ip)
    if (t && t.ate > Date.now() && t.n >= 8) return r.code(429).send({ erro: 'Muitas tentativas. Espere 15 minutos e tente de novo.' })
    const { senha } = corpo.parse(q.body), atual = await senhaAtual()
    if (!atual || !confere(senha, atual)) {
      tentativas.set(q.ip, { n: t && t.ate > Date.now() ? t.n + 1 : 1, ate: Date.now() + 15 * 60_000 })
      return r.code(401).send({ erro: 'Senha incorreta.' })
    }
    tentativas.delete(q.ip)
    await abrir(r)
    return { ok: true }
  })
  app.post('/api/acesso/sair', async (q, r) => {
    if (q.cookies[COOKIE]) await db.execute({ sql: 'DELETE FROM acessos WHERE hash=?', args: [sha(q.cookies[COOKIE])] })
    r.clearCookie(COOKIE, { path: '/' })
    return { ok: true }
  })
  app.addHook('onRequest', async (q, r) => {
    const rota = q.routeOptions.url ?? '' // rota casada pelo roteador, não o texto da URL
    if (!rota.startsWith('/api/') || rota.startsWith('/api/acesso') || rota === '/api/saude') return
    if (!(await logado(q.cookies[COOKIE]))) return r.code(401).send({ erro: 'Entre com sua senha para continuar.' })
  })
}
