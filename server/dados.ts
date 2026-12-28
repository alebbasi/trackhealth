import { dividir, kcalForca, somarMacros, seriesPorMusculo, seriesPrevistas, volumePorMusculo, volumeRegistro } from '../shared/calculos.ts'
import { diferenca, inicioSemana, semanaDe, somar } from '../shared/datas.ts'
import { gerarDicas } from '../shared/dicas.ts'
import { DIAS_PADRAO, LETRAS, METAS_PLANO } from '../shared/plano.ts'
import type { Consumo, DiaResumo, Exercicio, Local, Metas, Perfil, Registro, Resumo, ResumoAno, Sessao, TopAlimento, Treino } from '../shared/tipos.ts'
import { config, todos, type Banco } from './banco.ts'
import type { IndiceAlimentos } from './busca.ts'

export async function lerPerfil(db: Banco): Promise<Perfil> {
  return (await todos<Perfil>(db, 'SELECT nome, idade, altura_cm AS alturaCm, peso_kg AS pesoKg, fator FROM perfil'))[0]
}
/** Metas são versionadas: cada dia usa a versão que valia naquele dia. */
export async function lerMetas(db: Banco) {
  const l = (await todos<{ vigente_desde: string; dados: string }>(db, 'SELECT * FROM metas ORDER BY vigente_desde DESC'))
    .map(x => ({ desde: x.vigente_desde, m: { ...METAS_PLANO, ...JSON.parse(x.dados) } as Metas }))
  return (data: string) => (l.find(x => x.desde <= data) ?? l[l.length - 1]).m
}
export async function lerExercicios(db: Banco, local?: Local): Promise<Exercicio[]> {
  const l = await todos<any>(db, `SELECT * FROM exercicios WHERE ativo=1 ${local ? 'AND local=?' : ''} ORDER BY local, treino, ordem, id`, local ? [local] : [])
  return l.map(e => ({
    id: e.id, local: e.local, treino: e.treino, nome: e.nome, comoFazer: e.como_fazer, musculo: e.musculo, tipo: e.tipo,
    porLado: !!e.por_lado, halteres: !!e.halteres, repsMin: e.reps_min, repsMax: e.reps_max, series: e.series, ordem: e.ordem,
  }))
}
export async function lerSessoes(db: Banco, de: string, ate: string, local?: Local): Promise<Sessao[]> {
  const f = local ? ' AND local=?' : '', args = local ? [de, ate, local] : [de, ate]
  const [rs, ss] = await Promise.all([
    todos<any>(db, `SELECT * FROM registros WHERE data BETWEEN ? AND ?${f} ORDER BY data, treino, ordem, exercicio_id`, args),
    todos<any>(db, `SELECT * FROM series WHERE data BETWEEN ? AND ?${f} ORDER BY n`, args),
  ])
  const chave = (x: any) => `${x.data}|${x.local}|${x.treino}`
  const series = new Map<string, Registro['series']>()
  for (const s of ss) {
    const k = chave(s) + '|' + s.exercicio_id
    if (!series.has(k)) series.set(k, [])
    series.get(k)!.push({ reps: s.reps, kg: s.kg, segundos: s.segundos })
  }
  const m = new Map<string, Sessao>()
  for (const r of rs) {
    const k = chave(r)
    if (!m.has(k)) m.set(k, { data: r.data, local: r.local, treino: r.treino, registros: [] })
    m.get(k)!.registros.push({
      exercicioId: r.exercicio_id, nome: r.nome, musculo: r.musculo, tipo: r.tipo, fator: r.fator, feito: !!r.feito,
      series: series.get(k + '|' + r.exercicio_id) ?? [],
    })
  }
  return [...m.values()]
}

/** Dia previsto de cada treino na semana: o que foi feito manda; senão, a agenda da semana; senão, o padrão. */
export async function planejar(db: Banco, semana: string): Promise<Record<Treino, string>> {
  const padrao = { ...DIAS_PADRAO, ...JSON.parse((await config(db, 'dias_treino')) ?? '{}') }
  const ag = await todos<{ treino: Treino; data: string }>(db, 'SELECT treino, data FROM agenda WHERE semana=?', [semana])
  const r = {} as Record<Treino, string>
  for (const t of LETRAS) r[t] = ag.find(x => x.treino === t)?.data ?? somar(semana, padrao[t])
  return r
}

const SQL_VOLUME = `SELECT r.data, SUM(s.reps * s.kg * r.fator) AS kg FROM registros r JOIN series s USING (data, local, treino, exercicio_id)
  WHERE r.feito=1 AND r.tipo<>'tempo' GROUP BY r.data`
export async function volumesSemanais(db: Banco) {
  const m = new Map<string, number>()
  for (const x of await todos<{ data: string; kg: number }>(db, SQL_VOLUME)) {
    const s = inicioSemana(x.data)
    m.set(s, (m.get(s) ?? 0) + x.kg)
  }
  return m
}
/** As 2 primeiras semanas com carga são referência; depois, média das últimas 4 + 5%. */
export function metaDeVolume(vol: Map<string, number>, semana: string, manual: number | null) {
  const antes = [...vol].filter(([s, kg]) => s < semana && kg > 0).sort(([a], [b]) => (a < b ? -1 : 1)).map(x => x[1])
  if (manual) return { meta: manual, referencia: Math.min(2, antes.length) }
  if (antes.length < 2) return { meta: null, referencia: antes.length }
  const u = antes.slice(-4)
  return { meta: Math.round(u.reduce((a, b) => a + b, 0) / u.length * 1.05), referencia: 2 }
}
/** Semanas 1 e 2 do plano, contadas do primeiro treino: 2 séries em cada exercício. */
export async function semanasIniciais(db: Banco, semana: string) {
  const p = (await todos<{ d: string | null }>(db, 'SELECT MIN(data) AS d FROM registros WHERE feito=1'))[0]?.d
  return !p || diferenca(semana, inicioSemana(p)) < 14
}

export function resumirAno(datas: string[], hoje: string, meta: number): ResumoAno {
  const ano = Math.max(2027, Number(hoje.slice(0, 4))), ini = `${ano}-01-01`, fim = `${ano}-12-31`
  const doAno = datas.filter(d => d >= ini && d <= fim), dias = doAno.length
  const comecou = hoje >= ini, total = diferenca(fim, ini) + 1
  const corridos = comecou ? Math.min(total, diferenca(hoje, ini) + 1) : 0, restantes = total - corridos
  const porMes = Array(12).fill(0)
  for (const d of doAno) porMes[Number(d.slice(5, 7)) - 1]++
  const faltam = Math.max(0, meta - dias)
  return {
    ano, dias, meta, pct: meta ? dias / meta * 100 : 0, faltam, comecou, diasAteComecar: comecou ? 0 : diferenca(ini, hoje),
    ritmoAtual: corridos ? dias / Math.max(1, corridos / 7) : 0,
    ritmoNecessario: restantes ? faltam / (restantes / 7) : faltam,
    projecao: corridos ? Math.min(total, Math.round(corridos < 7 ? dias + restantes * dias / 7 : dias / corridos * total)) : 0,
    porMes, antes: comecou ? 0 : datas.filter(d => d.startsWith(String(ano - 1))).length,
  }
}

export const lerConsumo = (db: Banco, de: string, ate: string) =>
  todos<Consumo>(db, 'SELECT id, data, refeicao, alimento_id AS alimentoId, nome, gramas, porcao, kcal, p, c, g, f FROM consumo WHERE data BETWEEN ? AND ? ORDER BY criado, id', [de, ate])

export async function montarResumo(db: Banco, indice: IndiceAlimentos, semana: string, hoje: string): Promise<Resumo> {
  const datas = semanaDe(semana), fim = datas[6]
  const [metasEm, consumo, agua, sessoes, cardios, exercicios, vol, treinados, perfil, planejados, inicio] = await Promise.all([
    lerMetas(db), lerConsumo(db, semana, fim),
    todos<{ data: string; ml: number }>(db, 'SELECT * FROM agua WHERE data BETWEEN ? AND ?', [semana, fim]),
    lerSessoes(db, semana, fim),
    todos<{ data: string; kcal: number; minutos: number }>(db, 'SELECT data, kcal, minutos FROM cardios WHERE data BETWEEN ? AND ?', [semana, fim]),
    lerExercicios(db), volumesSemanais(db),
    todos<{ data: string }>(db, 'SELECT data FROM registros WHERE feito=1 UNION SELECT data FROM cardios ORDER BY data'),
    lerPerfil(db), planejar(db, semana), semanasIniciais(db, semana),
  ])
  const metas = metasEm(hoje < semana ? semana : hoje > fim ? fim : hoje)
  const dias: DiaResumo[] = datas.map(data => {
    const itens = consumo.filter(x => x.data === data), m = metasEm(data)
    const ses = sessoes.filter(s => s.data === data && s.registros.some(r => r.feito))
    const car = cardios.filter(c => c.data === data)
    const gastoTreino = ses.reduce((t, s) => {
      const feitos = s.registros.filter(r => r.feito).length
      return t + kcalForca(feitos, Math.max(feitos, exercicios.filter(e => e.local === s.local && e.treino === s.treino).length), m.pesoKg)
    }, 0)
    const gastoCardio = car.reduce((t, c) => t + c.kcal, 0), base = data <= hoje ? m.baseKcal : 0
    return {
      data, ...somarMacros(itens), itens: itens.length, aguaMl: agua.find(a => a.data === data)?.ml ?? 0,
      base, gastoTreino, gastoCardio, gasto: base + gastoTreino + gastoCardio,
      volume: ses.flatMap(s => s.registros).reduce((t, r) => t + volumeRegistro(r), 0),
      treinou: ses.length > 0 || car.length > 0,
      atividades: [...ses.map(s => `Treino ${s.treino} ${s.local === 'casa' ? 'em casa' : 'na academia'}`), ...(car.length ? ['Cardio'] : [])],
    }
  })
  const comComida = dias.filter(d => d.itens > 0), corridos = dias.filter(d => d.data <= hoje)
  const media = dividir(somarMacros(comComida), comComida.length)
  const tops = new Map<string, TopAlimento>()
  for (const x of consumo) {
    const t = tops.get(x.nome) ?? { nome: x.nome, alimentoId: x.alimentoId, gramas: 0, vezes: 0, kcal: 0, p: 0, c: 0, g: 0, f: 0 }
    t.gramas += x.gramas; t.vezes++
    for (const k of ['kcal', 'p', 'c', 'g', 'f'] as const) t[k] += x[k]
    tops.set(x.nome, t)
  }
  const top = [...tops.values()].sort((a, b) => b.kcal - a.kcal)
  const musculos = volumePorMusculo(sessoes.flatMap(s => s.registros))
  const feitas = seriesPorMusculo(sessoes.flatMap(s => s.registros).filter(r => r.feito).map(r => ({ id: r.exercicioId, musculo: r.musculo, series: r.series.length })))
  const previstas = seriesPorMusculo(exercicios.filter(e => e.local === 'academia').map(e => ({ ...e, series: seriesPrevistas(e, inicio) })))
  const mv = metaDeVolume(vol, semana, metas.volumeKg)
  // o dia de hoje só entra na média da água depois que passar, para não cobrar um dia pela metade
  const diasAgua = corridos.filter(d => d.data < hoje && (d.aguaMl > 0 || d.itens > 0))
  return {
    semana, hoje, metas, dias, media, diasComRegistro: comComida.length, nome: perfil.nome, planejados,
    mediaGasta: corridos.length ? corridos.reduce((t, d) => t + d.gasto, 0) / corridos.length : 0,
    saldoMedio: comComida.length ? comComida.reduce((t, d) => t + d.kcal - (d.gasto || metasEm(d.data).baseKcal), 0) / comComida.length : null,
    musculos, volume: musculos.reduce((t, m) => t + m.kg, 0), metaVolume: mv.meta, semanasReferencia: mv.referencia,
    seriesMusculo: [...new Set([...previstas.keys(), ...feitas.keys()])].map(musculo => ({ musculo, feitas: feitas.get(musculo) ?? 0, meta: previstas.get(musculo) ?? 0 })),
    historicoVolume: Array.from({ length: 8 }, (_, i) => { const s = somar(semana, (i - 7) * 7); return { semana: s, kg: vol.get(s) ?? 0 } }),
    top, cardioMin: cardios.reduce((t, c) => t + c.minutos, 0),
    dicas: gerarDicas({
      media, metas, dias: comComida.length, top, alimento: id => indice.obter(id),
      aguaMedia: diasAgua.length ? diasAgua.reduce((t, d) => t + d.aguaMl, 0) / diasAgua.length : 0, diasAgua: diasAgua.length,
    }),
    ano: resumirAno(treinados.map(x => x.data), hoje, metas.diasAno),
  }
}
