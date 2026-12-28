import compress from '@fastify/compress'
import cookie from '@fastify/cookie'
import estatico from '@fastify/static'
import Fastify, { type FastifyInstance } from 'fastify'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { z, ZodError } from 'zod'
import { CARDIOS, escalar, fatorDe, gastoBase, kcalCardio } from '../shared/calculos.ts'
import { inicioSemana, somar, valida } from '../shared/datas.ts'
import { LETRAS, MUSCULOS } from '../shared/plano.ts'
import type { Alimento, Exercicio, Treino } from '../shared/tipos.ts'
import { acesso } from './acesso.ts'
import { argsExercicio, atualizarFicha, config, gravarConfig, SQL_EXERCICIO, TABELAS_BACKUP, todos, type Banco } from './banco.ts'
import { IndiceAlimentos } from './busca.ts'
import { lerConsumo, lerExercicios, lerMetas, lerPerfil, lerSessoes, montarResumo, planejar, semanasIniciais, volumesSemanais, metaDeVolume } from './dados.ts'
import { buscarMarcas, MarcasIndisponivel } from './marcas.ts'

const data = z.string().refine(valida, 'Data inválida')
const local = z.enum(['academia', 'casa']), treino = z.enum(LETRAS as [Treino, ...Treino[]])
const refeicao = z.enum(['cafe', 'almoco', 'lanche', 'jantar', 'extra'])
const id = z.string().min(1).max(80).regex(/^[\w:.-]+$/)
const texto = (n: number) => z.string().trim().max(n)
const cem = z.number().min(0).max(100)

const zRegistro = z.object({
  data, local, treino, exercicioId: id, feito: z.boolean(),
  series: z.array(z.object({ reps: z.number().int().min(0).max(500), kg: z.number().min(0).max(1000), segundos: z.number().int().min(0).max(3600) })).max(12),
})
const zExercicio = z.object({
  id: id.optional(), local, treino, nome: texto(80).min(1), comoFazer: texto(500).default(''), musculo: z.enum(MUSCULOS as [string, ...string[]]),
  tipo: z.enum(['carga', 'corporal', 'tempo']), porLado: z.boolean(), halteres: z.boolean(), series: z.number().int().min(1).max(12).default(3),
  repsMin: z.number().int().min(1).max(600), repsMax: z.number().int().min(1).max(600), ordem: z.number().int().min(0).max(999).optional(),
}).refine(e => e.repsMax >= e.repsMin, 'O máximo de repetições precisa ser maior ou igual ao mínimo.')
const zCardio = z.object({ id, data, tipo: z.enum(CARDIOS.map(c => c.id) as [string, ...string[]]), minutos: z.number().int().min(1).max(600), intensidade: z.enum(['leve', 'moderada', 'alta']) })
const zItem = z.object({ id, data, refeicao, alimentoId: id, gramas: z.number().positive().max(5000), porcao: texto(60).default('') })
const zAlimento = z.object({
  id: id.optional(), nome: texto(120).min(2), marca: texto(60).default(''), kcal: z.number().min(0).max(950), p: cem, c: cem, g: cem, f: cem.default(0),
  porcoes: z.array(z.tuple([texto(40).min(1), z.number().positive().max(5000)])).max(6).default([]),
}).refine(a => a.p + a.c + a.g <= 105, 'Proteína, carboidrato e gordura somam mais de 100 g em 100 g de alimento. Confira os valores.')
const zMetas = z.object({
  kcal: z.number().int().min(1200).max(6000), p: z.number().min(20).max(400), c: z.number().min(30).max(900), g: z.number().min(20).max(300), f: z.number().min(5).max(100),
  aguaMl: z.number().int().min(1000).max(6000), diasAno: z.number().int().min(1).max(366), volumeKg: z.number().positive().max(500_000).nullable(), cardioMin: z.number().int().min(0).max(2000),
})
const zPerfil = z.object({ nome: texto(40), idade: z.number().int().min(14).max(110), alturaCm: z.number().min(120).max(230), pesoKg: z.number().min(30).max(350), fator: z.number().min(1.1).max(2) })

export async function criarApp(db: Banco, opcoes: { fetch?: typeof fetch; log?: boolean } = {}) {
  const app: FastifyInstance = Fastify({ logger: opcoes.log ? { level: 'warn' } : false, trustProxy: process.env.NODE_ENV === 'production' ? (_ip: string, salto: number) => salto < 1 : false, bodyLimit: 2_000_000 })
  await app.register(cookie)
  await app.register(compress, { threshold: 1024 })
  app.addHook('onSend', async (q, r) => {
    r.header('X-Content-Type-Options', 'nosniff').header('X-Frame-Options', 'DENY').header('Referrer-Policy', 'same-origin')
    if (q.url.startsWith('/api/')) r.header('Cache-Control', 'no-store')
  })
  app.setErrorHandler<Error & { statusCode?: number }>((e, _q, r) => {
    if (e instanceof ZodError) return r.code(400).send({ erro: e.issues[0].code === 'custom' ? e.issues[0].message : `Confira o campo ${e.issues[0].path.join('.') || 'enviado'}: ${e.issues[0].message}` })
    if (e.statusCode && e.statusCode < 500) return r.code(e.statusCode).send({ erro: e.message })
    app.log.error(e)
    return r.code(500).send({ erro: 'O servidor não conseguiu concluir. Tente de novo.' })
  })
  await acesso(app, db)

  /* ---------- alimentos ---------- */
  const indice = IndiceAlimentos.padrao()
  const carregarProprios = async () => {
    for (const a of await todos<any>(db, 'SELECT * FROM alimentos WHERE ativo=1')) indice.incluir({ ...a, porcoes: JSON.parse(a.porcoes) })
  }
  const contar = async () => { for (const u of await todos<{ i: string; n: number }>(db, 'SELECT alimento_id AS i, COUNT(*) AS n FROM consumo GROUP BY 1')) indice.contarUso(u.i, u.n) }
  await carregarProprios(); await contar()
  const guardarAlimento = async (a: Alimento) => {
    await db.execute({
      sql: `INSERT INTO alimentos (id,nome,marca,fonte,categoria,kcal,p,c,g,f,porcoes) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
        nome=excluded.nome, marca=excluded.marca, kcal=excluded.kcal, p=excluded.p, c=excluded.c, g=excluded.g, f=excluded.f, porcoes=excluded.porcoes, ativo=1`,
      args: [a.id, a.nome, a.marca ?? '', a.fonte, a.categoria, a.kcal, a.p, a.c, a.g, a.f, JSON.stringify(a.porcoes)],
    })
    indice.incluir(a)
  }

  app.get('/api/saude', async () => ({ ok: true, alimentos: indice.tamanho }))
  app.get('/api/alimentos', async q => {
    const { q: termo, limite } = z.object({ q: z.string().max(80).default(''), limite: z.coerce.number().int().min(1).max(60).default(30) }).parse(q.query)
    const t = performance.now(), itens = indice.buscar(termo, limite)
    return { itens, ms: Math.round((performance.now() - t) * 100) / 100 }
  })
  /** Mais usados primeiro na refeição pedida, com a última quantidade. */
  app.get('/api/alimentos/recentes', async q => {
    const { refeicao: r } = z.object({ refeicao }).parse(q.query)
    const l = await todos<{ i: string; gramas: number }>(db,
      `SELECT alimento_id AS i, gramas, MAX(criado) AS m, SUM(CASE WHEN refeicao=? THEN 3 ELSE 1 END) AS peso FROM consumo GROUP BY alimento_id ORDER BY peso DESC, m DESC LIMIT 20`, [r])
    return l.map(x => ({ alimento: indice.obter(x.i), gramas: x.gramas })).filter(x => x.alimento)
  })
  app.get('/api/alimentos/marcas', async (q, r) => {
    const { q: termo } = z.object({ q: z.string().trim().min(2).max(80) }).parse(q.query)
    try { return { itens: await buscarMarcas(db, termo, opcoes.fetch) } }
    catch (e) {
      if (e instanceof MarcasIndisponivel) return r.code(503).send({ erro: 'A base de produtos de marca não respondeu. Tente de novo em instantes ou cadastre o produto.' })
      throw e
    }
  })
  app.get('/api/alimentos/:id', async (q, r) => indice.obter((q.params as { id: string }).id) ?? r.code(404).send({ erro: 'Alimento não encontrado.' }))
  app.post('/api/alimentos', async (q, r) => {
    const a = zAlimento.parse(q.body)
    if (a.id && !a.id.startsWith('meu:')) return r.code(400).send({ erro: 'Só é possível editar alimentos que você cadastrou.' })
    const novo: Alimento = { ...a, id: a.id ?? 'meu:' + randomUUID(), fonte: 'Meu alimento', categoria: 'Meus alimentos' }
    await guardarAlimento(novo)
    return novo
  })
  /** Guarda um produto do Open Food Facts já convertido (vem do cache do próprio servidor). */
  app.post('/api/alimentos/importar', async (q, r) => {
    const { id: alvo } = z.object({ id: z.string().regex(/^off:\d{6,14}$/) }).parse(q.body)
    const existente = indice.obter(alvo)
    if (existente) return existente
    for (const c of await todos<{ dados: string }>(db, 'SELECT dados FROM cache_marcas WHERE dados LIKE ?', [`%"${alvo}"%`])) {
      const a = (JSON.parse(c.dados) as Alimento[]).find(x => x.id === alvo)
      if (a) { await guardarAlimento(a); return a }
    }
    return r.code(404).send({ erro: 'Busque o produto de novo.' })
  })
  app.delete('/api/alimentos/:id', async (q, r) => {
    const i = (q.params as { id: string }).id
    if (!i.startsWith('meu:')) return r.code(400).send({ erro: 'Só é possível excluir alimentos que você cadastrou.' })
    await db.execute({ sql: 'UPDATE alimentos SET ativo=0 WHERE id=?', args: [i] })
    indice.remover(i)
    return { ok: true }
  })

  /* ---------- consumo ---------- */
  app.get('/api/consumo', async q => {
    const { data: d } = z.object({ data }).parse(q.query)
    const [itens, metas] = await Promise.all([lerConsumo(db, d, d), lerMetas(db)])
    return { itens, metas: metas(d) }
  })
  app.post('/api/consumo', async (q, r) => {
    const itens = z.array(zItem).min(1).max(60).parse(q.body), agora = Date.now()
    const falta = itens.find(i => !indice.obter(i.alimentoId))
    if (falta) return r.code(404).send({ erro: 'Um dos alimentos não existe mais na base. Busque de novo.' })
    await db.batch(itens.map((i, n) => {
      const a = indice.obter(i.alimentoId)!, m = escalar(a, i.gramas)
      return {
        sql: 'INSERT INTO consumo VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',
        args: [i.id, i.data, i.refeicao, i.alimentoId, a.nome, i.gramas, i.porcao, m.kcal, m.p, m.c, m.g, m.f, agora + n],
      }
    }), 'write')
    itens.forEach(i => indice.contarUso(i.alimentoId))
    return { ok: true }
  })
  app.put('/api/consumo/:id', async (q, r) => {
    const i = id.parse((q.params as { id: string }).id)
    const b = z.object({ gramas: z.number().positive().max(5000), porcao: texto(60).default(''), refeicao }).parse(q.body)
    const at = (await todos<{ gramas: number }>(db, 'SELECT gramas FROM consumo WHERE id=?', [i]))[0]
    if (!at) return r.code(404).send({ erro: 'Este item já foi removido.' })
    const x = b.gramas / at.gramas // proporcional ao que foi registrado, mesmo se o alimento mudou depois
    await db.execute({ sql: 'UPDATE consumo SET gramas=?, porcao=?, refeicao=?, kcal=kcal*?, p=p*?, c=c*?, g=g*?, f=f*? WHERE id=?', args: [b.gramas, b.porcao, b.refeicao, x, x, x, x, x, i] })
    return { ok: true }
  })
  app.delete('/api/consumo/:id', async q => { await db.execute({ sql: 'DELETE FROM consumo WHERE id=?', args: [id.parse((q.params as { id: string }).id)] }); return { ok: true } })

  /* ---------- água ---------- */
  app.put('/api/agua', async q => {
    const b = z.object({ data, ml: z.number().int().min(0).max(6000) }).parse(q.body)
    await db.execute({ sql: 'INSERT INTO agua VALUES (?,?) ON CONFLICT(data) DO UPDATE SET ml=excluded.ml', args: [b.data, b.ml] })
    return { ok: true }
  })

  /* ---------- treinos ---------- */
  app.get('/api/treinos', async q => {
    const b = z.object({ local, semana: data }).parse(q.query), sem = inicioSemana(b.semana), fim = somar(sem, 6)
    const [exercicios, todasSessoes, planejados, inicio, metasEm, vol, passadas] = await Promise.all([
      lerExercicios(db, b.local), lerSessoes(db, sem, fim), planejar(db, sem), semanasIniciais(db, sem), lerMetas(db), volumesSemanais(db),
      lerSessoes(db, somar(sem, -180), somar(sem, -1), b.local),
    ])
    // último desempenho concluído de cada exercício antes desta semana
    const ultimas: Record<string, unknown> = {}
    for (const s of passadas) for (const r of s.registros) if (r.feito && r.series.length) ultimas[r.exercicioId] = { data: s.data, series: r.series }
    const outras = todasSessoes.filter(s => s.local !== b.local && s.registros.some(r => r.feito)).map(s => ({ data: s.data, local: s.local, treino: s.treino }))
    return {
      semana: sem, exercicios, sessoes: todasSessoes.filter(s => s.local === b.local), outras, planejados, semanasIniciais: inicio, ultimas,
      metaVolume: metaDeVolume(vol, sem, metasEm(fim).volumeKg).meta,
    }
  })
  app.put('/api/treinos/registro', async (q, r) => {
    const b = zRegistro.parse(q.body), k = [b.data, b.local, b.treino, b.exercicioId]
    const e = (await todos<any>(db, 'SELECT * FROM exercicios WHERE id=?', [b.exercicioId]))[0]
    if (!e) return r.code(404).send({ erro: 'Este exercício não existe mais.' })
    const comandos = [
      { sql: `INSERT INTO registros VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(data,local,treino,exercicio_id) DO UPDATE SET feito=excluded.feito`,
        args: [...k, e.nome, e.musculo, e.tipo, fatorDe({ porLado: !!e.por_lado, halteres: !!e.halteres }), +b.feito, e.ordem] },
      { sql: 'DELETE FROM series WHERE data=? AND local=? AND treino=? AND exercicio_id=?', args: k },
      ...b.series.map((s, i) => ({ sql: 'INSERT INTO series VALUES (?,?,?,?,?,?,?,?)', args: [...k, i, s.reps, s.kg, s.segundos] })),
    ]
    await db.batch(comandos, 'write')
    return { ok: true }
  })
  app.post('/api/treinos/mover', async (q, r) => {
    const b = z.object({ treino, local, de: data, para: data }).parse(q.body), sem = inicioSemana(b.para)
    if (inicioSemana(b.de) !== sem) return r.code(400).send({ erro: 'Escolha um dia da mesma semana.' })
    if (b.de === b.para) return { ok: true }
    const ocupado = await todos(db, 'SELECT 1 FROM registros WHERE data=? AND local=? AND treino=? LIMIT 1', [b.para, b.local, b.treino])
    if (ocupado.length) return r.code(409).send({ erro: 'Já existe este treino no dia escolhido.' })
    const chaves = [b.para, b.de, b.local, b.treino]
    await db.batch([
      { sql: 'INSERT INTO agenda VALUES (?,?,?) ON CONFLICT(semana,treino) DO UPDATE SET data=excluded.data', args: [sem, b.treino, b.para] },
      { sql: 'UPDATE registros SET data=? WHERE data=? AND local=? AND treino=?', args: chaves },
      { sql: 'UPDATE series SET data=? WHERE data=? AND local=? AND treino=?', args: chaves },
    ], 'write')
    return { ok: true }
  })
  app.post('/api/exercicios', async q => {
    const b = zExercicio.parse(q.body)
    const max = (await todos<{ m: number | null }>(db, 'SELECT MAX(ordem) AS m FROM exercicios WHERE local=? AND treino=?', [b.local, b.treino]))[0].m
    const e: Exercicio = { ...b, id: b.id ?? 'ex-' + randomUUID(), ordem: b.ordem ?? (max ?? -1) + 1 }
    await db.execute({ sql: SQL_EXERCICIO, args: argsExercicio(e) })
    return e
  })
  app.delete('/api/exercicios/:id', async q => { await db.execute({ sql: 'UPDATE exercicios SET ativo=0 WHERE id=?', args: [id.parse((q.params as { id: string }).id)] }); return { ok: true } })

  /* ---------- cardio ---------- */
  app.get('/api/cardio', async q => {
    const sem = inicioSemana(z.object({ semana: data }).parse(q.query).semana)
    const [itens, metas] = await Promise.all([todos(db, 'SELECT * FROM cardios WHERE data BETWEEN ? AND ? ORDER BY data DESC, rowid DESC', [sem, somar(sem, 6)]), lerMetas(db)])
    return { itens, metas: metas(somar(sem, 6)) }
  })
  app.post('/api/cardio', async q => {
    const b = zCardio.parse(q.body), peso = (await lerMetas(db))(b.data).pesoKg
    await db.execute({ sql: 'INSERT INTO cardios VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING', args: [b.id, b.data, b.tipo, b.minutos, b.intensidade, kcalCardio(b.tipo, b.intensidade, b.minutos, peso)] })
    return { ok: true }
  })
  app.delete('/api/cardio/:id', async q => { await db.execute({ sql: 'DELETE FROM cardios WHERE id=?', args: [id.parse((q.params as { id: string }).id)] }); return { ok: true } })

  /* ---------- resumo e ajustes ---------- */
  app.get('/api/resumo', async q => {
    const b = z.object({ semana: data, hoje: data }).parse(q.query)
    return montarResumo(db, indice, inicioSemana(b.semana), b.hoje)
  })
  app.get('/api/ajustes', async q => {
    const { hoje } = z.object({ hoje: data }).parse(q.query)
    return { perfil: await lerPerfil(db), metas: (await lerMetas(db))(hoje), dias: JSON.parse((await config(db, 'dias_treino'))!) }
  })
  app.put('/api/ajustes', async q => {
    const dia = z.number().int().min(0).max(6)
    const b = z.object({ hoje: data, perfil: zPerfil, metas: zMetas, dias: z.object({ A: dia, B: dia, C: dia, D: dia }) }).parse(q.body), p = b.perfil
    const m = { ...b.metas, pesoKg: p.pesoKg, baseKcal: gastoBase(p) }
    await db.batch([
      { sql: 'UPDATE perfil SET nome=?, idade=?, altura_cm=?, peso_kg=?, fator=? WHERE id=1', args: [p.nome, p.idade, p.alturaCm, p.pesoKg, p.fator] },
      { sql: 'INSERT INTO metas VALUES (?,?) ON CONFLICT(vigente_desde) DO UPDATE SET dados=excluded.dados', args: [b.hoje, JSON.stringify(m)] },
    ], 'write')
    await gravarConfig(db, 'dias_treino', JSON.stringify(b.dias))
    return { ok: true }
  })
  app.get('/api/backup', async (_q, r) => {
    const t: Record<string, unknown> = {}
    for (const n of TABELAS_BACKUP) t[n] = await todos(db, `SELECT * FROM ${n}`)
    r.header('Content-Disposition', 'attachment; filename="trackhealth-backup.json"')
    return { app: 'TrackHealth', versao: 1, dias_treino: await config(db, 'dias_treino'), tabelas: t }
  })
  app.post('/api/backup', { bodyLimit: 40_000_000 }, async (q, r) => {
    const celula = z.union([z.string(), z.number(), z.null()])
    const p = z.object({ app: z.literal('TrackHealth'), versao: z.literal(1), dias_treino: z.string().max(100), tabelas: z.record(z.string(), z.array(z.record(z.string(), celula))) }).safeParse(q.body)
    if (!p.success || TABELAS_BACKUP.some(n => !p.data.tabelas[n]) || p.data.tabelas.perfil.length !== 1 || !p.data.tabelas.metas.length)
      return r.code(400).send({ erro: 'Este arquivo não é um backup do TrackHealth.' })
    const comandos: { sql: string; args: (string | number | null)[] }[] = []
    for (const n of TABELAS_BACKUP) {
      const colunas = (await todos<{ name: string }>(db, `PRAGMA table_info(${n})`)).map(c => c.name)
      comandos.push({ sql: `DELETE FROM ${n}`, args: [] })
      for (const l of p.data.tabelas[n]) comandos.push({ sql: `INSERT INTO ${n} (${colunas.join(',')}) VALUES (${colunas.map(() => '?').join(',')})`, args: colunas.map(c => l[c] ?? (c === 'series' ? 3 : null)) })
    }
    comandos.push({ sql: `UPDATE config SET valor=? WHERE chave='dias_treino'`, args: [p.data.dias_treino] })
    JSON.parse(p.data.dias_treino)
    await db.batch(comandos, 'write') // tudo ou nada
    await atualizarFicha(db) // o backup pode ser da ficha antiga
    await carregarProprios(); await contar()
    return { ok: true }
  })

  /* ---------- site ---------- */
  const dist = resolve(import.meta.dirname, '../dist')
  if (existsSync(dist)) await app.register(estatico, {
    root: dist, setHeaders: (r, p) => { r.header('Cache-Control', p.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache') },
  })
  app.setNotFoundHandler((q, r) => q.url.startsWith('/api/') || !existsSync(dist) ? r.code(404).send({ erro: 'Rota não encontrada.' }) : r.sendFile('index.html'))
  return app
}
