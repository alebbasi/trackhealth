import { beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { criarApp } from '../server/app.ts'
import { abrirBanco, atualizarFicha, perfilInicial, todos, type Banco } from '../server/banco.ts'
import { IndiceAlimentos } from '../server/busca.ts'
import { metaDeVolume, resumirAno } from '../server/dados.ts'
import { escalar, gastoBase, kcalCardio, seriesPorMusculo, somarMacros, volumePorMusculo } from '../shared/calculos.ts'
import { inicioSemana, somar } from '../shared/datas.ts'
import { EXERCICIOS, PERFIL_PLANO, PLANO_ALIMENTAR, REFEICOES } from '../shared/plano.ts'

let app: FastifyInstance, cookie = '', db: Banco, pedidosOff = 0, offCai = false, cheio = 0
const produto = { code: '7891000100103', product_name: 'Barra de Cereal', brands: 'Marca X', serving_quantity: 22, nutriments: { 'energy-kcal_100g': 400, proteins_100g: 5, carbohydrates_100g: 70, fat_100g: 10, fiber_100g: 4 } }
const falso = (async () => {
  pedidosOff++
  if (offCai) throw new Error('fora do ar')
  if (cheio-- > 0) return new Response('', { status: 503 })
  return new Response(JSON.stringify({ products: [produto, { code: '1234567', product_name: 'Sem dados' }, { ...produto, code: '7891000100999', nutriments: { ...produto.nutriments, 'energy-kcal_100g': 150 } }] }))
}) as unknown as typeof fetch
async function api(method: string, url: string, body?: unknown) {
  const r = await app.inject({ method: method as 'GET', url, headers: { cookie }, ...(body === undefined ? {} : { payload: body as object }) })
  return { status: r.statusCode, corpo: r.json() }
}
const SEG = '2027-03-01'
beforeAll(async () => {
  db = await abrirBanco('file:' + join(mkdtempSync(join(tmpdir(), 'th-')), 't.db'))
  app = await criarApp(db, { fetch: falso })
})

describe('acesso', () => {
  it('bloqueia dados sem senha, inclusive com URL disfarçada', async () => {
    for (const u of ['/api/ajustes?hoje=2027-01-01', '/%61pi/ajustes?hoje=2027-01-01', '//api/ajustes', '/api/backup'])
      expect([401, 403, 404]).toContain((await app.inject(u)).statusCode)
  })
  it('cria, recusa senha errada e entra', async () => {
    expect((await api('POST', '/api/acesso/criar', { senha: '123' })).status).toBe(400)
    const r = await app.inject({ method: 'POST', url: '/api/acesso/criar', payload: { senha: 'segredo1' } })
    cookie = r.headers['set-cookie']!.toString().split(';')[0]
    expect((await api('POST', '/api/acesso/criar', { senha: 'outra123' })).status).toBe(409)
    expect((await api('POST', '/api/acesso/entrar', { senha: 'errada' })).status).toBe(401)
    expect((await api('GET', '/api/ajustes?hoje=2027-01-01')).status).toBe(200)
  })
})

describe('cálculos', () => {
  it('gasto base segue a fórmula de Mifflin-St Jeor', () => expect(gastoBase(PERFIL_PLANO)).toBe(1846))
  it('perfil inicial vem do ambiente e é validado', () => {
    expect(perfilInicial('40,170,65.5')).toMatchObject({ idade: 40, alturaCm: 170, pesoKg: 65.5 })
    expect(perfilInicial('')).toEqual(PERFIL_PLANO)
    expect(() => perfilInicial('40,1.70,65')).toThrow('PERFIL_INICIAL')
  })
  it('cardio moderado de 20 min', () => expect(kcalCardio('caminhada', 'moderada', 20, 90)).toBe(75))
  it('volume por músculo: lado, halteres, corporal e tempo', () => {
    const s = (reps: number, kg: number, segundos = 0) => ({ reps, kg, segundos })
    const r = (musculo: string, tipo: any, fator: number, series: any[], feito = true) => ({ exercicioId: 'x', nome: 'x', musculo, tipo, fator, feito, series })
    const v = volumePorMusculo([
      r('Costas', 'carga', 1, [s(12, 30), s(10, 35)]), r('Costas', 'carga', 1, [s(10, 100)], false),
      r('Ombros', 'carga', 2, [s(10, 5)]), r('Glúteos', 'corporal', 2, [s(15, 0)]), r('Abdômen', 'tempo', 1, [s(0, 0, 30), s(0, 0, 20)]),
    ])
    expect(v.find(x => x.musculo === 'Costas')!.kg).toBe(710)
    expect(v.find(x => x.musculo === 'Ombros')!.kg).toBe(100)
    expect(v.find(x => x.musculo === 'Glúteos')).toMatchObject({ kg: 0, reps: 30 })
    expect(v.find(x => x.musculo === 'Abdômen')).toMatchObject({ kg: 0, segundos: 50 })
  })
  it('meta de volume: 2 semanas de referência, depois média + 5%', () => {
    const v = new Map([['2027-01-04', 1000], ['2027-01-11', 2000]])
    expect(metaDeVolume(v, '2027-01-11', null).meta).toBeNull()
    expect(metaDeVolume(v, '2027-01-18', null).meta).toBe(1575)
  })
  it('meta de 180 dias', () => {
    const a = resumirAno(['2026-12-30', '2027-01-02', '2027-01-04'], '2027-01-14', 180)
    expect(a).toMatchObject({ dias: 2, faltam: 178, comecou: true }); expect(a.ritmoAtual).toBe(1)
    expect(resumirAno(['2026-12-20'], '2026-12-27', 180)).toMatchObject({ dias: 0, comecou: false, diasAteComecar: 5, antes: 1, projecao: 0 })
  })
  it('semana começa na segunda, também na virada do ano', () => {
    expect(inicioSemana('2027-01-03')).toBe('2026-12-28'); expect(inicioSemana('2026-12-28')).toBe('2026-12-28')
  })
})

describe('alimentos', () => {
  const ix = IndiceAlimentos.padrao(), um = (q: string) => ix.buscar(q)[0]?.nome
  it('o plano existe na base e chega perto dos totais do PDF', () => {
    let kcal = 0
    for (const [r, itens] of Object.entries(PLANO_ALIMENTAR)) {
      const t = somarMacros(itens.map(([id, g]) => escalar(ix.obter(id)!, g)))
      kcal += t.kcal
      expect(Math.abs(t.kcal / REFEICOES.find(x => x.id === r)!.kcal - 1), r + ' ' + t.kcal).toBeLessThan(0.12)
    }
    expect(Math.abs(kcal / 1890 - 1)).toBeLessThan(0.06)
  })
  it.each([
    ['arroz', 'Arroz branco cozido'], ['feijao', 'Feijão-carioca cozido'], ['frango grelhado', 'Peito de frango grelhado, sem pele'], ['peito de frango', 'Peito de frango grelhado, sem pele'],
    ['mussarela', 'Queijo muçarela'], ['aipim cozido', 'Mandioca cozida'], ['coca cola', 'Refrigerante de cola'], ['ovo', 'Ovo de galinha cozido'], ['pao frances', 'Pão francês'],
    ['bananna', 'Banana-prata'], ['choclate', 'Chocolate ao leite'], ['iogurt', 'Iogurte natural integral'], ['tilapia', 'Tilápia grelhada'], ['macarrao', 'Macarrão cozido'],
    ['strogonoff de frango', 'Estrogonofe de frango'], ['leite', 'Leite de vaca integral'], ['castanha de caju', 'Castanha-de-caju torrada'], ['whey', 'Whey protein concentrado (pó)'], ['carne moida', 'Carne moída (acém) cozida'],
    ['patinho', 'Patinho grelhado ou moído, sem gordura'], ['batata doce', 'Batata-doce cozida'], ['azeite', 'Azeite de oliva extravirgem'], ['maca', 'Maçã fuji com casca'], ['pizza', undefined],
  ])('busca "%s"', (q, n) => { if (n) expect(um(q)).toBe(n); else expect(um(q)).toMatch(/pizza/i) })
  it('é rápida: menos de 15 ms por busca em média', () => {
    const t = performance.now()
    for (let i = 0; i < 20; i++) for (const q of ['a', 'fr', 'frango', 'pao integral', 'xyzqwert', 'chocolat', 'leite desnatado']) ix.buscar(q)
    expect((performance.now() - t) / 140).toBeLessThan(15)
  })
  it('cadastro próprio aparece na busca e valida valores', async () => {
    expect((await api('POST', '/api/alimentos', { nome: 'Impossível', kcal: 100, p: 60, c: 60, g: 0 })).status).toBe(400)
    const a = (await api('POST', '/api/alimentos', { nome: 'Bolinho da vó', kcal: 300, p: 5, c: 40, g: 12, porcoes: [['Unidade', 40]] })).corpo
    expect((await api('GET', '/api/alimentos?q=bolinho vo')).corpo.itens[0].id).toBe(a.id)
  })
  it('marcas: converte, usa cache e pode ser importado', async () => {
    const r = await api('GET', '/api/alimentos/marcas?q=barra')
    expect(r.corpo.itens).toHaveLength(1)
    await api('GET', '/api/alimentos/marcas?q=Barra'); expect(pedidosOff).toBe(1)
    expect((await api('POST', '/api/alimentos/importar', { id: 'off:7891000100103' })).status).toBe(200)
    expect((await api('GET', '/api/alimentos?q=barra cereal marca')).corpo.itens[0].fonte).toBe('Open Food Facts')
    cheio = 1; expect((await api('GET', '/api/alimentos/marcas?q=lotado')).status).toBe(200)
    offCai = true; expect((await api('GET', '/api/alimentos/marcas?q=outra')).status).toBe(503)
  })
})

describe('semana completa', () => {
  const reg = (data: string, exercicioId: string, kg: number, extra = {}) => api('PUT', '/api/treinos/registro', {
    data, local: 'academia', treino: 'A', exercicioId, feito: true, series: [{ reps: 10, kg, segundos: 0 }, { reps: 10, kg, segundos: 0 }], ...extra })
  it('treino alimenta o resumo; repetir o envio não duplica', async () => {
    for (let i = 0; i < 2; i++) expect((await reg(SEG, 'academia-A-1', 30)).status).toBe(200)
    await reg(SEG, 'academia-A-4', 5)
    const r = (await api('GET', `/api/resumo?semana=${SEG}&hoje=${SEG}`)).corpo
    expect(r.volume).toBe(800); expect(r.dias[0].treinou).toBe(true); expect(r.ano.dias).toBe(1)
    expect(r.dias[0].gastoTreino).toBe(47)
  })
  it('academia, casa e cardio no mesmo dia contam 1; cardio sozinho conta', async () => {
    await api('PUT', '/api/treinos/registro', { data: SEG, local: 'casa', treino: 'A', exercicioId: 'casa-A-1', feito: true, series: [{ reps: 10, kg: 0, segundos: 0 }] })
    for (const [id, d] of [['c1', SEG], ['c2', somar(SEG, 1)], ['c2', somar(SEG, 1)]]) await api('POST', '/api/cardio', { id, data: d, tipo: 'caminhada', minutos: 20, intensidade: 'moderada' })
    const r = (await api('GET', `/api/resumo?semana=${SEG}&hoje=${somar(SEG, 1)}`)).corpo
    expect(r.ano.dias).toBe(2); expect(r.cardioMin).toBe(40)
  })
  it('mover leva os registros junto e editar o exercício não muda o passado', async () => {
    const qui = somar(SEG, 3)
    expect((await api('POST', '/api/treinos/mover', { treino: 'A', local: 'academia', de: SEG, para: qui })).status).toBe(200)
    const e = (await api('GET', `/api/treinos?local=academia&semana=${SEG}`)).corpo
    expect(e.sessoes[0].data).toBe(qui); expect(e.sessoes[0].registros[0].series).toHaveLength(2)
    await api('POST', '/api/exercicios', { ...e.exercicios[0], musculo: 'Bíceps', halteres: true })
    const r = (await api('GET', `/api/resumo?semana=${SEG}&hoje=${qui}`)).corpo
    expect(r.musculos.find((m: any) => m.musculo === 'Costas').kg).toBe(600)
    const prox = (await api('GET', `/api/treinos?local=academia&semana=${somar(SEG, 14)}`)).corpo
    expect(prox.semanasIniciais).toBe(false); expect(e.semanasIniciais).toBe(true); expect(prox.ultimas['academia-A-1'].series[0].kg).toBe(30)
  })
  it('excesso de gordura gera dica com troca calculada', async () => {
    const it = (id: string, alimentoId: string, gramas: number) => ({ id, data: SEG, refeicao: 'almoco', alimentoId, gramas })
    expect((await api('POST', '/api/consumo', [it('a', 'taco:93', 200), it('b', 'taco:381', 250), it('c', 'taco:260', 30), it('d', 'taco:3', 300)])).status).toBe(200)
    const r = (await api('GET', `/api/resumo?semana=${SEG}&hoje=${SEG}`)).corpo
    const d = r.dicas.find((x: any) => x.id === 'alto-g')
    expect(d.trocas.length).toBeGreaterThan(1); expect(d.culpados[0].nome).toMatch(/Picanha/)
    await api('PUT', '/api/consumo/d', { gramas: 150, refeicao: 'jantar' })
    const d2 = (await api('GET', '/api/consumo?data=' + SEG)).corpo.itens.find((x: any) => x.id === 'd')
    expect(d2.kcal).toBeCloseTo(192.5, 0); expect(d2.refeicao).toBe('jantar')
  })
  it('metas novas não alteram semanas passadas', async () => {
    const a = (await api('GET', '/api/ajustes?hoje=' + SEG)).corpo
    expect((await api('PUT', '/api/ajustes', { hoje: '2027-04-05', perfil: { ...a.perfil, pesoKg: 80 }, dias: a.dias, metas: { ...a.metas, kcal: 1800 } })).status).toBe(200)
    expect((await api('GET', `/api/resumo?semana=${SEG}&hoje=2027-04-05`)).corpo.metas.kcal).toBe(1890)
    expect((await api('GET', `/api/resumo?semana=2027-04-05&hoje=2027-04-05`)).corpo.metas).toMatchObject({ kcal: 1800, baseKcal: 1976 })
  })
  it('backup volta igual e arquivo estranho é recusado sem apagar nada', async () => {
    const b = (await api('GET', '/api/backup')).corpo
    expect((await api('POST', '/api/backup', { app: 'x' })).status).toBe(400)
    const ruim = structuredClone(b); ruim.tabelas.agua = [{ data: null, ml: null }]
    expect((await api('POST', '/api/backup', ruim)).status).toBe(500)
    expect((await todos(db, 'SELECT * FROM consumo')).length).toBe(4)
    expect((await api('POST', '/api/backup', b)).status).toBe(200)
    expect((await api('GET', '/api/backup')).corpo).toEqual(b)
  })
})

describe('ficha ABCD', () => {
  it('as séries por músculo batem com a tabela da ficha', () => {
    const m = seriesPorMusculo(EXERCICIOS.filter(e => e.local === 'academia'))
    expect(Object.fromEntries(m)).toMatchObject({ Costas: 11, Bíceps: 11.5, Peito: 7, Ombros: 9, Tríceps: 9.5, Quadríceps: 12.5, 'Posterior de coxa': 8, Glúteos: 13, Panturrilhas: 6 })
    expect(new Set(EXERCICIOS.map(e => e.id)).size).toBe(EXERCICIOS.length)
  })
  it('o resumo conta séries feitas e previstas', async () => {
    const r = (await api('GET', `/api/resumo?semana=${SEG}&hoje=${SEG}`)).corpo
    expect(r.seriesMusculo.find((x: any) => x.musculo === 'Costas')).toEqual({ musculo: 'Costas', feitas: 2, meta: 4 }) // a puxada virou Bíceps em um teste anterior
    expect(r.planejados.D).toBe(somar(SEG, 4))
  })
  it('banco da ficha antiga é atualizado uma vez, sem perder histórico nem escolhas', async () => {
    const b = await abrirBanco('file:' + join(mkdtempSync(join(tmpdir(), 'th-')), 'a.db'))
    const q = (sql: string, args: any[] = []) => b.execute({ sql, args })
    await q("DELETE FROM exercicios WHERE id LIKE 'abcd-%'")
    await q("INSERT INTO exercicios (id,local,treino,nome,como_fazer,musculo,tipo,por_lado,halteres,reps_min,reps_max,ordem) VALUES ('academia-B-1','academia','B','Mesa flexora','','Posterior de coxa','carga',0,0,10,12,0), ('ex-meu','academia','B','Meu exercício','','Lombar','carga',0,0,10,12,9)")
    await q("UPDATE exercicios SET treino='A' WHERE id='academia-A-2'")
    await q('UPDATE config SET valor=? WHERE chave=?', ['{"A":0,"B":2,"C":4}', 'dias_treino'])
    await q(`UPDATE metas SET dados=json_set(dados,'$.cardioMin',60)`)
    await q("INSERT INTO registros VALUES ('2026-12-27','academia','A','academia-A-2','Supino na máquina','Peito','carga',1,1,1)")
    await atualizarFicha(b)
    const ativos = await todos<any>(b, 'SELECT id, treino, series FROM exercicios WHERE ativo=1')
    expect(ativos.map(x => x.id).sort()).toEqual([...EXERCICIOS.map(e => e.id), 'ex-meu'].sort())
    expect(ativos.find(x => x.id === 'academia-A-2')).toMatchObject({ treino: 'C', series: 4 })
    expect((await todos<any>(b, 'SELECT treino FROM registros'))[0].treino).toBe('A')
    expect((await todos<any>(b, "SELECT valor FROM config WHERE chave='dias_treino'"))[0].valor).toBe('{"A":0,"B":1,"C":3,"D":4}')
    const cardio = async () => JSON.parse((await todos<any>(b, 'SELECT dados FROM metas'))[0].dados).cardioMin
    expect(await cardio()).toBe(80)
    await q(`UPDATE metas SET dados=json_set(dados,'$.cardioMin',60)`); await q("UPDATE exercicios SET ativo=0 WHERE id='abcd-peck-deck'")
    await atualizarFicha(b)
    expect(await cardio()).toBe(60); expect((await todos<any>(b, "SELECT ativo FROM exercicios WHERE id='abcd-peck-deck'"))[0].ativo).toBe(0)
  })
  it('backup da ficha antiga é restaurado já na ABCD', async () => {
    const b = (await api('GET', '/api/backup')).corpo
    b.dias_treino = '{"A":0,"B":3,"C":5}'
    b.tabelas.exercicios = b.tabelas.exercicios.filter((e: any) => !e.id.startsWith('abcd-')).map(({ series, ...e }: any) => e)
    expect((await api('POST', '/api/backup', b)).status).toBe(200)
    expect((await api('GET', `/api/treinos?local=academia&semana=${SEG}`)).corpo.exercicios.filter((e: any) => e.treino === 'D')).toHaveLength(5)
    expect((await api('GET', '/api/ajustes?hoje=' + SEG)).corpo.dias).toEqual({ A: 0, B: 3, C: 5, D: 4 })
  })
})
