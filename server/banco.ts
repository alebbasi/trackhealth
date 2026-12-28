import { createClient, type Client, type InValue } from '@libsql/client'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { gastoBase } from '../shared/calculos.ts'
import { DIAS_PADRAO, EXERCICIOS, EXERCICIOS_ABC_FORA, METAS_PLANO, PERFIL_PLANO } from '../shared/plano.ts'

export type Banco = Client
const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS acessos (hash TEXT PRIMARY KEY, expira INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS perfil (id INTEGER PRIMARY KEY CHECK (id = 1), nome TEXT NOT NULL, idade INTEGER NOT NULL, altura_cm REAL NOT NULL, peso_kg REAL NOT NULL, fator REAL NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS metas (vigente_desde TEXT PRIMARY KEY, dados TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS exercicios (id TEXT PRIMARY KEY, local TEXT NOT NULL, treino TEXT NOT NULL, nome TEXT NOT NULL, como_fazer TEXT NOT NULL, musculo TEXT NOT NULL,
    tipo TEXT NOT NULL, por_lado INTEGER NOT NULL, halteres INTEGER NOT NULL, reps_min INTEGER NOT NULL, reps_max INTEGER NOT NULL, ordem INTEGER NOT NULL, ativo INTEGER NOT NULL DEFAULT 1, series INTEGER NOT NULL DEFAULT 3)`,
  `CREATE TABLE IF NOT EXISTS agenda (semana TEXT NOT NULL, treino TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (semana, treino))`,
  // nome, músculo e fator são copiados para o registro: editar um exercício não muda o histórico
  `CREATE TABLE IF NOT EXISTS registros (data TEXT NOT NULL, local TEXT NOT NULL, treino TEXT NOT NULL, exercicio_id TEXT NOT NULL, nome TEXT NOT NULL, musculo TEXT NOT NULL,
    tipo TEXT NOT NULL, fator INTEGER NOT NULL, feito INTEGER NOT NULL, ordem INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (data, local, treino, exercicio_id))`,
  `CREATE TABLE IF NOT EXISTS series (data TEXT NOT NULL, local TEXT NOT NULL, treino TEXT NOT NULL, exercicio_id TEXT NOT NULL, n INTEGER NOT NULL, reps INTEGER NOT NULL, kg REAL NOT NULL, segundos INTEGER NOT NULL,
    PRIMARY KEY (data, local, treino, exercicio_id, n))`,
  `CREATE TABLE IF NOT EXISTS cardios (id TEXT PRIMARY KEY, data TEXT NOT NULL, tipo TEXT NOT NULL, minutos INTEGER NOT NULL, intensidade TEXT NOT NULL, kcal REAL NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS cardios_data ON cardios(data)`,
  `CREATE TABLE IF NOT EXISTS agua (data TEXT PRIMARY KEY, ml INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS alimentos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, marca TEXT NOT NULL, fonte TEXT NOT NULL, categoria TEXT NOT NULL, kcal REAL NOT NULL, p REAL NOT NULL, c REAL NOT NULL, g REAL NOT NULL, f REAL NOT NULL, porcoes TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS consumo (id TEXT PRIMARY KEY, data TEXT NOT NULL, refeicao TEXT NOT NULL, alimento_id TEXT NOT NULL, nome TEXT NOT NULL, gramas REAL NOT NULL, porcao TEXT NOT NULL,
    kcal REAL NOT NULL, p REAL NOT NULL, c REAL NOT NULL, g REAL NOT NULL, f REAL NOT NULL, criado INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS consumo_data ON consumo(data)`,
  `CREATE TABLE IF NOT EXISTS cache_marcas (termo TEXT PRIMARY KEY, dados TEXT NOT NULL, criado INTEGER NOT NULL)`,
]
/** Tabelas que entram no backup (senha e sessões ficam de fora). */
export const TABELAS_BACKUP = ['perfil', 'metas', 'exercicios', 'agenda', 'registros', 'series', 'cardios', 'agua', 'alimentos', 'consumo'] as const

export async function abrirBanco(url = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || 'file:./dados/trackhealth.db'): Promise<Banco> {
  if (url.startsWith('file:') && !url.includes(':memory:')) mkdirSync(dirname(resolve(url.slice(5))), { recursive: true })
  const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined })
  await db.batch(ESQUEMA, 'write')
  if (!(await todos<{ name: string }>(db, 'PRAGMA table_info(exercicios)')).some(c => c.name === 'series')) await db.execute('ALTER TABLE exercicios ADD COLUMN series INTEGER NOT NULL DEFAULT 3')
  if (!(await db.execute('SELECT 1 FROM perfil')).rows.length) await semear(db)
  await atualizarFicha(db)
  return db
}

/**
 * Leva dados da ficha ABC para a ABCD. Pode rodar sempre: só age no que ainda está na ficha antiga.
 * Registros não mudam e exercícios criados pela pessoa ficam. Agenda e exercícios são conferidos à parte porque a versão do Claude os guarda em documentos separados.
 */
export async function atualizarFicha(db: Banco) {
  const c: { sql: string; args: InValue[] }[] = []
  const dias = JSON.parse((await config(db, 'dias_treino')) ?? '{}')
  if (dias.D === undefined) {
    const padraoAntigo = dias.A === 0 && dias.B === 2 && dias.C === 4, usados = [dias.A, dias.B, dias.C]
    const livre = [4, 5, 3, 2, 1, 0, 6].find(d => !usados.includes(d))!
    c.push({ sql: 'INSERT INTO config VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor', args: ['dias_treino', JSON.stringify(padraoAntigo ? DIAS_PADRAO : { ...DIAS_PADRAO, ...dias, D: livre })] })
    // a meta antiga do plano era 3 x 20 min; quem escolheu outro valor fica com ele
    for (const m of await todos<{ vigente_desde: string; dados: string }>(db, 'SELECT * FROM metas')) {
      const d = JSON.parse(m.dados)
      if (d.cardioMin === 60) c.push({ sql: 'UPDATE metas SET dados=? WHERE vigente_desde=?', args: [JSON.stringify({ ...d, cardioMin: METAS_PLANO.cardioMin }), m.vigente_desde] })
    }
  }
  if (!(await todos(db, `SELECT 1 FROM exercicios WHERE id='abcd-peck-deck'`)).length) {
    c.push({ sql: `UPDATE exercicios SET ativo=0 WHERE id IN (${EXERCICIOS_ABC_FORA.map(() => '?').join()})`, args: EXERCICIOS_ABC_FORA })
    c.push(...EXERCICIOS.map(e => ({ sql: SQL_EXERCICIO, args: argsExercicio(e) })))
  }
  if (c.length) await db.batch(c, 'write')
}

/** PERFIL_INICIAL="idade,altura em cm,peso em kg". Só vale na criação do banco. */
export function perfilInicial(texto = process.env.PERFIL_INICIAL) {
  if (!texto) return PERFIL_PLANO
  const [idade, alturaCm, pesoKg] = texto.split(',').map(Number)
  if (!(Number.isInteger(idade) && idade >= 14 && idade <= 110 && alturaCm >= 120 && alturaCm <= 230 && pesoKg >= 30 && pesoKg <= 350)) throw new Error('PERFIL_INICIAL inválido. Use idade,altura,peso, por exemplo 30,165,70.')
  return { ...PERFIL_PLANO, idade, alturaCm, pesoKg }
}

async function semear(db: Banco) {
  const p = perfilInicial()
  await db.batch([
    { sql: 'INSERT OR IGNORE INTO perfil VALUES (1,?,?,?,?,?)', args: [p.nome, p.idade, p.alturaCm, p.pesoKg, p.fator] },
    { sql: 'INSERT OR IGNORE INTO metas VALUES (?,?)', args: ['2000-01-01', JSON.stringify({ ...METAS_PLANO, pesoKg: p.pesoKg, baseKcal: gastoBase(p) })] },
    { sql: 'INSERT OR IGNORE INTO config VALUES (?,?)', args: ['dias_treino', JSON.stringify(DIAS_PADRAO)] },
    ...EXERCICIOS.map(e => ({ sql: SQL_EXERCICIO, args: argsExercicio(e) })),
  ], 'write')
}
export const SQL_EXERCICIO = `INSERT INTO exercicios (id,local,treino,nome,como_fazer,musculo,tipo,por_lado,halteres,reps_min,reps_max,ordem,series) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET treino=excluded.treino, series=excluded.series, nome=excluded.nome, como_fazer=excluded.como_fazer, musculo=excluded.musculo, tipo=excluded.tipo, por_lado=excluded.por_lado, halteres=excluded.halteres,
  reps_min=excluded.reps_min, reps_max=excluded.reps_max, ordem=excluded.ordem, ativo=1`
export const argsExercicio = (e: (typeof EXERCICIOS)[number]): InValue[] =>
  [e.id, e.local, e.treino, e.nome, e.comoFazer, e.musculo, e.tipo, +e.porLado, +e.halteres, e.repsMin, e.repsMax, e.ordem, e.series]

export async function todos<T>(db: Banco, sql: string, args: InValue[] = []): Promise<T[]> {
  const r = await db.execute({ sql, args })
  return r.rows.map(l => Object.fromEntries(r.columns.map((c, i) => [c, l[i]]))) as T[]
}
export async function config(db: Banco, chave: string) {
  return (await todos<{ valor: string }>(db, 'SELECT valor FROM config WHERE chave=?', [chave]))[0]?.valor
}
export const gravarConfig = (db: Banco, chave: string, valor: string) =>
  db.execute({ sql: 'INSERT INTO config VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor', args: [chave, valor] })
