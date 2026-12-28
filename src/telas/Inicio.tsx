import { ArrowDown, ArrowRight, Check, Heart, Info, Lightbulb, Minus, Plus, Settings, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, CartesianGrid, Cell, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmt, litros, NOMES } from '@shared/calculos'
import { curta, DIAS, DIAS3, inicioSemana, MESES } from '@shared/datas'
import { LETRAS, TREINOS } from '@shared/plano'
import type { Dica, Macros, Resumo } from '@shared/tipos'
import { salvarAgua, useDia, useResumo } from '../dados/ganchos'
import { Anel, Botao, Carregando, Cartao, FaixaDias, Icone, Medidor, NavegaSemana, Pilulas, Tabela } from '../ui/base'
import { ArteInicio } from '../ui/ilustracoes'

const COR: Record<keyof Macros, string> = { kcal: 'var(--color-lilas)', p: 'var(--color-prot)', c: 'var(--color-carb)', g: 'var(--color-gord)', f: 'var(--color-fibra)' }

export default function Inicio() {
  const { dia, hoje } = useDia(), q = useResumo(dia, hoje)
  if (!q.data) return <Carregando erro={q.error} tentar={() => q.refetch()} />
  const r = q.data
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
      <h1 className="sr-only">Início</h1>
      <Abertura r={r} /><Ano r={r} /><Agua r={r} /><Balanco r={r} /><MacrosCartao r={r} /><Diminuir r={r} /><Metas r={r} /><Volume r={r} />
    </div>
  )
}

function Abertura({ r }: { r: Resumo }) {
  const { hoje, dia } = useDia(), h = new Date().getHours()
  const feitos = new Set(r.dias.flatMap(d => d.atividades.filter(a => a.startsWith('Treino')).map(a => a[7])))
  const esta = inicioSemana(dia) === inicioSemana(hoje)
  const prox = LETRAS.filter(t => !feitos.has(t)).sort((a, b) => (r.planejados[a] < r.planejados[b] ? -1 : 1))[0]
  const doDia = prox && r.planejados[prox] <= hoje
  return (
    <section className="relative overflow-hidden rounded-[1.75rem] bg-linear-100 from-lilas-escuro from-20% via-lilas via-70% to-[#a88aef] p-5 text-white sm:p-7 lg:col-span-8">
      <div className="flex items-center justify-between"><NavegaSemana claro /><Link to="/ajustes" aria-label="Ajustes" className="grid size-11 place-items-center rounded-full hover:bg-white/15 lg:hidden"><Settings size={21} /></Link></div>
      <div className="mt-2 mb-5 flex items-end justify-between gap-2">
        <div className="relative z-10 min-w-0">
          <p className="text-3xl leading-tight font-extrabold sm:text-4xl">{h < 5 || h >= 18 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde'}{r.nome && `, ${r.nome}`}</p>
          <p className="mt-2 max-w-sm">{feitos.size} de {LETRAS.length} treinos do plano {esta ? 'nesta semana' : 'na semana'}{esta && prox ? `. ${doDia ? 'O próximo é' : `${DIAS[r.dias.findIndex(d => d.data === r.planejados[prox])]} é dia do`} ${doDia ? 'o ' : ''}${prox}, ${TREINOS[prox].toLowerCase()}.` : '.'}</p>
          {esta && prox && <Link to="/academia" state={{ treino: prox }} className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 font-bold text-lilas-escuro hover:bg-lilas-fundo">Abrir treino {prox}<ArrowRight size={18} /></Link>}
        </div>
        <ArteInicio className="-mr-2 hidden h-40 shrink-0 min-[430px]:block sm:h-44" />
      </div>
      <FaixaDias claro marca={d => r.dias.find(x => x.data === d)?.treinou ? <span title="Dia treinado" className="grid size-5 place-items-center rounded-full bg-white text-lilas-escuro ring-1 ring-lilas-claro"><Check size={13} strokeWidth={3.5} aria-label="treinado" /></span> : Object.entries(r.planejados).filter(([t, x]) => x === d && !feitos.has(t)).map(([t]) => t).join('')} />
    </section>
  )
}

function Ano({ r }: { r: Resumo }) {
  const a = r.ano, mes = Number(r.hoje.slice(5, 7)) - 1
  return (
    <Cartao titulo={`${a.meta} dias em ${a.ano}`} className="lg:col-span-4" apoio={a.comecou ? undefined : `A contagem começa em ${a.diasAteComecar} ${a.diasAteComecar === 1 ? 'dia' : 'dias'}.`}>
      <div className="flex items-center gap-5 lg:flex-col lg:gap-4 xl:flex-row">
        <Anel pct={a.pct} tamanho={132} rotulo={`${a.dias} de ${a.meta} dias treinados`}><span className="block text-4xl leading-none font-extrabold">{a.dias}</span><span className="text-sm text-suave">{fmt(a.pct)}% da meta</span></Anel>
        <dl className="grid gap-2.5 text-sm">
          <div><dt className="text-suave">Faltam</dt><dd className="text-base font-bold">{a.faltam} dias</dd></div>
          <div><dt className="text-suave">Ritmo atual</dt><dd className="text-base font-bold">{a.comecou ? `${fmt(a.ritmoAtual, 1)} por semana` : 'Ainda não começou'}</dd></div>
          <div><dt className="text-suave">Ritmo necessário</dt><dd className="text-base font-bold">{fmt(a.ritmoNecessario, 1)} por semana</dd></div>
        </dl>
      </div>
      <div className="mt-5 grid grid-cols-12 gap-0.5" role="img" aria-label={'Dias treinados por mês: ' + a.porMes.map((n, i) => `${MESES[i]} ${n}`).join(', ')}>
        {a.porMes.map((n, i) => <div key={i} title={`${MESES[i]}: ${n} dias`} className="text-center"><div className="flex h-9 items-end border-b border-linha"><div className="mx-auto w-2.5 rounded-t bg-lilas" style={{ height: `${Math.min(100, n / 22 * 100)}%` }} /></div><span className={`text-xs ${a.comecou && i === mes ? 'font-bold' : 'text-suave'}`}>{MESES[i][0].toUpperCase()}</span></div>)}
      </div>
      <p className="mt-3 text-sm text-suave">{a.comecou ? `Mantendo esse ritmo, você termina o ano com ${a.projecao} dias.` : `Já são ${a.antes} ${a.antes === 1 ? 'dia treinado' : 'dias treinados'} em ${a.ano - 1}. Treinos e cardios avulsos contam.`}</p>
    </Cartao>
  )
}

function Agua({ r }: { r: Resumo }) {
  const { dia, hoje } = useDia(), meta = r.metas.aguaMl, ml = r.dias.find(d => d.data === dia)?.aguaMl ?? 0
  const futuro = dia > hoje, total = r.dias.reduce((t, d) => t + d.aguaMl, 0), corridos = r.dias.filter(d => d.data <= hoje)
  // hoje só é cobrado na semana quando já bateu a meta
  const exigidos = corridos.filter(d => d.data < hoje || d.aguaMl >= meta), somaEx = exigidos.reduce((t, d) => t + d.aguaMl, 0)
  const semanaOk = somaEx >= exigidos.length * meta * 0.95
  const n = Math.round(meta / 500), pct = Math.min(100, ml / meta * 100), por = (v: number) => salvarAgua(dia, Math.max(0, Math.min(6000, v)))
  return (
    <Cartao titulo="Água" apoio={dia === hoje ? 'Hoje' : curta(dia)} className="lg:col-span-12"
      lado={<p className="text-right"><span className="text-3xl leading-none font-extrabold">{litros(ml)}</span><span className="block text-sm text-suave">de {litros(meta)}</span></p>}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:flex-nowrap">
        <Icone rotulo="Tirar 500 ml" className="order-2 !size-12 sm:order-1 ring-1 ring-linha" disabled={ml <= 0 || futuro} onClick={() => por(ml - 500)}><Minus size={20} /></Icone>
        <div className="order-1 w-full min-w-0 pt-1 sm:order-2 sm:w-auto sm:flex-1">
          <div className="relative h-16 overflow-hidden rounded-2xl bg-lilas-fundo sm:h-20" role="progressbar" aria-label="Água do dia" aria-valuemin={0} aria-valuemax={meta} aria-valuenow={Math.min(ml, meta)} aria-valuetext={`${litros(ml)} de ${litros(meta)}`}>
            <div className="absolute inset-y-0 left-0 bg-linear-to-r from-[#a88aef] to-lilas transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }}>{pct > 0 && pct < 100 && <span className="absolute inset-y-0 right-0 w-1 bg-lilas-escuro" />}</div>
            {Array.from({ length: n * 5 - 1 }, (_, i) => i + 1).map(i => { const dentro = i / (n * 5) * 100 < pct; return <span key={i} className="absolute top-0 w-0.5 -translate-x-1/2 rounded-b" style={{ left: `${i / (n * 5) * 100}%`, height: i % 5 === 0 ? '46%' : '20%', background: dentro ? 'rgb(255 255 255 / .75)' : 'var(--color-lilas-claro)' }} /> })}
            <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>{Array.from({ length: n }, (_, i) => <button key={i} type="button" tabIndex={-1} disabled={futuro} aria-label={`Marcar ${litros((i + 1) * 500)}`} onClick={() => por((i + 1) * 500)} className="hover:bg-white/15" />)}</div>
          </div>
          <div className="relative mt-1.5 h-5 text-xs text-suave" aria-hidden>{Array.from({ length: n + 1 }, (_, i) => <span key={i} className={`absolute whitespace-nowrap ${i === 0 ? '' : i === n ? '-translate-x-full font-bold text-tinta' : '-translate-x-1/2'}`} style={{ left: `${i / n * 100}%` }}>{fmt(i * 0.5, i % 2 ? 1 : 0)}{i === n ? ' L' : ''}</span>)}</div>
        </div>
        <Botao className="order-3 max-sm:flex-1" disabled={ml >= 6000 || futuro} aria-label="Adicionar 500 ml" onClick={() => por(ml + 500)}><Plus size={22} />500 ml</Botao>
      </div>
      <div className="mt-5 grid gap-4 border-t border-linha pt-4 sm:grid-cols-[1fr_16rem] sm:items-end">
        <div className="grid gap-2 text-sm">
          <Estado ok={ml >= meta} texto={futuro ? 'Este dia ainda não chegou.' : ml >= meta ? `Meta do dia batida${ml > meta ? `, com ${litros(ml - meta)} a mais` : ''}.` : `Faltam ${litros(meta - ml)} ${dia === hoje ? 'hoje' : 'neste dia'}.`} neutro={ml < meta && dia >= hoje} />
          <Estado ok={semanaOk} neutro={!exigidos.length} texto={`Semana: ${litros(total)} de ${litros(meta * 7)}. ${!exigidos.length ? 'O primeiro dia está em andamento.' : semanaOk ? 'Você está dentro da meta até aqui.' : `Média de ${litros(somaEx / exigidos.length)} por dia, abaixo da meta.`}`} />
          {ml >= 5000 && <Estado ok={false} texto="Passou de 5 L. Distribua ao longo do dia e pare se sentir mal-estar." />}
        </div>
        <div className="grid grid-cols-7 gap-1.5" role="img" aria-label={'Água por dia: ' + r.dias.map((d, i) => `${DIAS3[i]} ${litros(d.aguaMl)}`).join(', ')}>
          {r.dias.map((d, i) => <div key={d.data} title={`${DIAS3[i]}: ${litros(d.aguaMl)}`} className="text-center"><div className="flex h-12 items-end overflow-hidden rounded-md bg-lilas-fundo"><div className={`w-full rounded-t transition-[height] ${d.aguaMl >= meta ? 'bg-lilas' : 'bg-lilas-claro'}`} style={{ height: `${Math.min(100, d.aguaMl / meta * 100)}%` }} /></div><span className="text-xs text-suave">{DIAS3[i][0]}</span></div>)}
        </div>
      </div>
    </Cartao>
  )
}
function Estado({ ok, neutro, texto }: { ok: boolean; neutro?: boolean; texto: string }) {
  const I = neutro ? Info : ok ? Check : TriangleAlert
  return <p className="flex items-start gap-2"><span className={`mt-px grid size-5 shrink-0 place-items-center rounded-full ${neutro ? 'bg-lilas-fundo text-lilas-escuro' : ok ? 'bg-ok-fundo text-ok' : 'bg-alerta-fundo text-alerta'}`}><I size={12} strokeWidth={3} /></span>{texto}</p>
}

/** Marcas redondas no eixo, sempre com folga acima do maior valor. */
function escala(max: number) {
  const p = 10 ** Math.floor(Math.log10(max / 4)), passo = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x * 4 >= max)!, n = Math.ceil(max / passo)
  return { domain: [0, n * passo] as [number, number], ticks: Array.from({ length: n + 1 }, (_, i) => i * passo) }
}
const eixo = { fontSize: 12, fill: '#6b6780' }
function Dicinha({ active, payload, label, un }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; un: string }) {
  if (!active || !payload?.length) return null
  return <div className="rounded-xl bg-tinta px-3 py-2 text-sm text-white shadow-lg"><p className="font-semibold">{label}</p>{payload.map(p => <p key={p.name}>{p.name}: {fmt(p.value)} {un}</p>)}</div>
}
const Legenda = ({ itens }: { itens: [string, string, boolean?][] }) => <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">{itens.map(([n, c, l]) => <li key={n} className="flex items-center gap-2">{l ? <span className="w-4 border-t-2 border-dashed border-suave" /> : <span className="size-3 rounded" style={{ background: c }} />}{n}</li>)}</ul>

function Balanco({ r }: { r: Resumo }) {
  const s = r.saldoMedio
  const dados = r.dias.map((d, i) => ({ dia: DIAS3[i], Consumidas: Math.round(d.kcal), Gastas: Math.round(d.gasto) }))
  return (
    <Cartao titulo="Calorias da semana" apoio="Média por dia" className="lg:col-span-7">
      <dl className="mb-5 grid grid-cols-3 gap-2">
        <Num nome="Consumidas" v={r.diasComRegistro ? fmt(r.media.kcal) : '–'} ap={r.diasComRegistro ? `${r.diasComRegistro} ${r.diasComRegistro === 1 ? 'dia' : 'dias'} com registro` : 'Sem registros'} />
        <Num nome="Gastas" v={r.mediaGasta ? fmt(r.mediaGasta) : '–'} ap="Estimativa" />
        <Num nome="Saldo" v={s === null ? '–' : (s > 0 ? '+' : s < 0 ? '−' : '') + fmt(Math.abs(s))} ap={s === null ? 'Registre refeições' : s < 0 ? 'Déficit' : 'Superávit'} />
      </dl>
      <Legenda itens={[['Consumidas', '#7c5cd6'], ['Gastas', '#cfc3ee'], [`Meta: ${fmt(r.metas.kcal)} kcal`, '', true]]} />
      <div className="h-56" role="img" aria-label="Gráfico de calorias consumidas e gastas por dia"><ResponsiveContainer>
        <ComposedChart data={dados} margin={{ top: 6, right: 4, left: -4, bottom: 0 }} barGap={2} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke="#e8e5f0" /><XAxis dataKey="dia" tickLine={false} axisLine={{ stroke: '#cfc9de' }} tick={eixo} />
          <YAxis tickLine={false} axisLine={false} tick={eixo} width={52} tickFormatter={v => fmt(v)} {...escala(Math.max(r.metas.kcal, ...dados.flatMap(d => [d.Consumidas, d.Gastas])))} />
          <Tooltip cursor={{ fill: '#efeafc88' }} content={<Dicinha un="kcal" />} />
          <Bar dataKey="Consumidas" fill="#7c5cd6" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} /><Bar dataKey="Gastas" fill="#cfc3ee" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          <ReferenceLine y={r.metas.kcal} stroke="#6b6780" strokeWidth={1.5} strokeDasharray="6 4" />
        </ComposedChart></ResponsiveContainer></div>
      <Tabela colunas={['Dia', 'Consumidas', 'Gastas', 'Meta']} linhas={dados.map(d => [d.dia, fmt(d.Consumidas), fmt(d.Gastas), fmt(r.metas.kcal)])} />
      <p className="mt-3 text-xs text-suave">Gastas = {fmt(r.metas.baseKcal)} kcal do dia a dia + treinos e cardio registrados. O saldo compara só os dias com comida registrada.</p>
    </Cartao>
  )
}
const Num = ({ nome, v, ap }: { nome: string; v: string; ap: string }) => <div className="min-w-0"><dt className="text-sm text-suave">{nome}</dt><dd className="text-2xl font-extrabold sm:text-3xl">{v}</dd><dd className="text-xs text-suave">{ap}</dd></div>

function MacrosCartao({ r }: { r: Resumo }) {
  const { dia, hoje } = useDia(), [modo, setModo] = useState<'dia' | 'semana'>('dia')
  const d = r.dias.find(x => x.data === dia)!, m: Macros = modo === 'dia' ? d : r.media, vazio = modo === 'dia' ? !d?.itens : !r.diasComRegistro
  const partes = (x: Macros) => { const e = [x.p * 4, x.c * 4, x.g * 9], t = e[0] + e[1] + e[2] || 1; return e.map(v => v / t * 100) }
  return (
    <Cartao titulo="Macronutrientes" className="lg:col-span-5" lado={<Pilulas rotulo="Período" valor={modo} mudar={setModo} opcoes={[{ id: 'dia', nome: dia === hoje ? 'Hoje' : curta(dia) }, { id: 'semana', nome: 'Média' }]} />}>
      {vazio ? <div className="rounded-2xl bg-lilas-fundo p-5"><p className="font-semibold">Nenhum alimento registrado {modo === 'dia' ? 'neste dia' : 'nesta semana'}.</p><p className="mt-1 mb-4 text-sm text-suave">Registre uma refeição para ver os macros e o que ajustar.</p><Link to="/nutricao" className="inline-flex h-11 items-center rounded-full bg-lilas px-5 font-semibold text-white">Registrar refeição</Link></div> : <>
        <div className="mb-5 grid gap-2.5">{[['Você', partes(m)], ['Plano', partes(r.metas)]].map(([n, p]) => (
          <div key={n as string} className="grid grid-cols-[3rem_1fr] items-center gap-2 text-sm"><span className="text-suave">{n as string}</span>
            <div className="flex h-7 gap-0.5" role="img" aria-label={`${n}: proteína ${fmt((p as number[])[0])}%, carboidrato ${fmt((p as number[])[1])}%, gordura ${fmt((p as number[])[2])}% das calorias`}>{(p as number[]).map((v, i) => v > 0 && <span key={i} className="grid place-items-center rounded text-xs font-bold text-white" style={{ width: `${v}%`, background: [COR.p, '#b56512', '#17806a'][i] }}>{v >= 12 && `${fmt(v)}%`}</span>)}</div></div>
        ))}</div>
        <div className="grid gap-4">{(['p', 'c', 'g', 'f'] as const).map(k => {
          const v = m[k], meta = r.metas[k], dif = v - meta, lim = k === 'p' ? 1.15 : 1.05, acima = k !== 'f' && v > meta * lim
          return <div key={k}><div className="mb-2 flex items-baseline justify-between gap-2"><span className="flex items-center gap-2 font-semibold"><span className="size-2.5 rounded-full" style={{ background: COR[k] }} />{NOMES[k]}</span><span className="text-sm"><b className="text-base">{fmt(v)}</b> / {fmt(meta)} g</span></div>
            <Medidor valor={v} meta={meta} cor={COR[k]} limite={k === 'f' ? 99 : lim} rotulo={`${NOMES[k]}: ${fmt(v)} de ${fmt(meta)} gramas`} />
            <p className={`mt-1.5 text-xs ${acima ? 'font-semibold text-alerta' : 'text-suave'}`}>{acima ? <span className="inline-flex items-center gap-1"><ArrowDown size={13} strokeWidth={3} />Diminuir {fmt(dif)} g{modo === 'semana' ? ' por dia' : ''}</span> : dif >= -0.5 ? 'Meta alcançada' : `Faltam ${fmt(-dif)} g`}</p></div>
        })}</div></>}
    </Cartao>
  )
}

function Diminuir({ r }: { r: Resumo }) {
  const alto = r.dicas.find(d => d.tipo === 'excesso')?.macro as keyof Macros | undefined
  const [esc, setEsc] = useState<keyof Macros | null>(null), k = esc ?? alto ?? 'kcal'
  const lista = [...r.top].filter(x => x[k] > 0).sort((a, b) => b[k] - a[k]), total = lista.reduce((t, x) => t + x[k], 0), max = lista[0]?.[k] || 1, un = k === 'kcal' ? 'kcal' : 'g'
  const culpados = new Set(r.dicas.find(d => d.tipo === 'excesso' && d.macro === k)?.culpados.map(c => c.nome))
  return (
    <Cartao titulo="O que pesa e o que mudar" apoio="Alimentos registrados na semana e ajustes sugeridos" className="lg:col-span-12">
      <div className="grid gap-7 lg:grid-cols-[5fr_7fr]">
        <div className="min-w-0">
          <Pilulas rotulo="Nutriente" valor={k} mudar={setEsc} opcoes={(['kcal', 'g', 'c', 'p'] as const).map(id => ({ id, nome: NOMES[id] }))} className="mb-4" />
          {!lista.length ? <p className="text-suave">Os alimentos da semana aparecem aqui, do que mais pesa para o que menos pesa.</p> : <ol className="grid gap-3">{lista.slice(0, 6).map(x => (
            <li key={x.nome} title={`${fmt(x.gramas)} g na semana`}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium">{x.nome}</span><span className="shrink-0"><b>{fmt(x[k])}</b> {un}, {fmt(x[k] / total * 100)}%</span></div>
              <div className="h-3"><div className="h-full rounded-r" style={{ width: `${Math.max(1, x[k] / max * 100)}%`, background: culpados.has(x.nome) ? 'var(--color-alerta-barra)' : 'var(--color-lilas-claro)' }} /></div></li>
          ))}</ol>}
          {culpados.size > 0 && <p className="mt-3 flex items-center gap-2 text-sm"><span className="size-3 rounded bg-alerta-barra" />Comece a diminuir por estes</p>}
          {lista.length > 0 && <Tabela colunas={['Alimento', 'Gramas', ...(['kcal', 'p', 'c', 'g'] as const).map(x => NOMES[x])]} linhas={r.top.map(x => [x.nome, fmt(x.gramas), fmt(x.kcal), fmt(x.p), fmt(x.c), fmt(x.g)])} />}
        </div>
        <div className="grid min-w-0 content-start gap-3">
          {!r.dicas.length && <div className="rounded-2xl bg-lilas-fundo p-5"><p className="font-semibold">As dicas dependem do que você registra.</p><p className="mt-1 text-sm text-suave">Com um dia de alimentação já dá para comparar com a meta e sugerir trocas.</p></div>}
          {r.dicas.map((d, i) => <DicaCartao key={d.id} d={d} aberta={i === 0} />)}
        </div>
      </div>
    </Cartao>
  )
}
function DicaCartao({ d, aberta }: { d: Dica; aberta: boolean }) {
  const I = d.tipo === 'ok' ? Check : d.tipo === 'cuidado' ? Heart : d.tipo === 'excesso' ? TriangleAlert : Lightbulb
  const cor = d.tipo === 'excesso' || d.tipo === 'cuidado' ? 'bg-alerta-fundo text-alerta' : d.tipo === 'ok' ? 'bg-ok-fundo text-ok' : 'bg-lilas-fundo text-lilas-escuro'
  return (
    <details open={aberta} className="group rounded-2xl ring-1 ring-linha">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 [&::-webkit-details-marker]:hidden"><span className={`grid size-9 shrink-0 place-items-center rounded-full ${cor}`}><I size={18} /></span><span className="flex-1 font-bold">{d.titulo}</span><ArrowDown size={17} className="shrink-0 text-suave transition-transform group-open:rotate-180" /></summary>
      <div className="grid gap-4 px-4 pb-4 text-sm">
        <p>{d.texto}</p>
        {d.trocas.length > 0 && <div><h3 className="mb-2 font-bold">Troque</h3><ul className="grid gap-2">{d.trocas.map(t => (
          <li key={t.de + t.para} className="rounded-xl bg-fundo p-3"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-suave">{t.de}</span><ArrowRight size={14} className="text-suave" aria-label="por" /><b>{t.para}</b><span className="rounded-full bg-ok-fundo px-2.5 py-0.5 text-xs font-bold text-ok sm:ml-auto">{t.economia}</span></div><p className="mt-1 text-suave">{t.detalhe}</p></li>
        ))}</ul></div>}
        {d.rotina.length > 0 && <div><h3 className="mb-1.5 font-bold">{d.tipo === 'excesso' ? 'Na rotina' : 'Como ajustar'}</h3><ul className="grid list-disc gap-1.5 pl-4 marker:text-lilas">{d.rotina.map(x => <li key={x}>{x}</li>)}</ul></div>}
      </div>
    </details>
  )
}

function Metas({ r }: { r: Resumo }) {
  const c = r.dias.filter(d => d.data <= r.hoje), agua = c.length ? c.reduce((t, d) => t + d.aguaMl, 0) / c.length : 0
  const linhas = [
    { n: 'Calorias por dia', v: r.media.kcal, m: r.metas.kcal, t: `${fmt(r.media.kcal)} de ${fmt(r.metas.kcal)} kcal`, teto: true },
    { n: 'Água por dia', v: agua, m: r.metas.aguaMl, t: `${litros(agua)} de ${litros(r.metas.aguaMl)}` },
    { n: 'Volume de treino', v: r.volume, m: r.metaVolume, t: r.metaVolume ? `${fmt(r.volume)} de ${fmt(r.metaVolume)} kg` : `${fmt(r.volume)} kg. Meta após 2 semanas de referência (${r.semanasReferencia} de 2)` },
    { n: 'Cardio', v: r.cardioMin, m: r.metas.cardioMin || null, t: r.metas.cardioMin ? `${r.cardioMin} de ${r.metas.cardioMin} min` : `${r.cardioMin} min` },
    { n: `Dias treinados em ${r.ano.ano}`, v: r.ano.dias, m: r.ano.meta, t: `${r.ano.dias} de ${r.ano.meta} dias` },
  ]
  return (
    <Cartao titulo="Metas e onde você está" apoio="O traço escuro marca a meta" className="lg:col-span-5">
      <ul className="grid gap-5">{linhas.map(l => <li key={l.n}><div className="mb-2 flex justify-between gap-3"><span className="font-semibold">{l.n}</span>{l.m && <span className="font-bold">{fmt(l.v / l.m * 100)}%</span>}</div>
        {l.m ? <Medidor valor={l.v} meta={l.m} altura={10} limite={l.teto ? 1.05 : 99} rotulo={`${l.n}: ${l.t}`} /> : <div className="h-2.5 rounded-full bg-lilas-fundo" />}<p className="mt-1.5 text-sm text-suave">{l.t}</p></li>)}</ul>
    </Cartao>
  )
}

function Volume({ r }: { r: Resumo }) {
  const dados = r.historicoVolume.map(h => ({ sem: curta(h.semana), Volume: Math.round(h.kg), atual: h.semana === r.semana })), max = Math.max(1, ...r.musculos.map(m => m.kg))
  return (
    <Cartao titulo="Volume de treino" apoio="Séries × repetições × carga, academia e casa" className="lg:col-span-7" lado={<p className="shrink-0 text-right"><span className="text-3xl leading-none font-extrabold">{fmt(r.volume)}</span> <span className="text-sm text-suave">kg na semana</span></p>}>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="min-w-0"><h3 className="mb-3 text-sm font-semibold">Por músculo</h3>{!r.musculos.length ? <p className="text-sm text-suave">Marque um exercício como feito para ver o volume por músculo.</p> : <ul className="grid gap-3">{r.musculos.map(m => <li key={m.musculo}><div className="mb-1 flex justify-between gap-2 text-sm"><span>{m.musculo}</span><b className="shrink-0">{descreverVolume(m)}</b></div><div className="h-2.5"><div className="h-full rounded-r bg-lilas" style={{ width: `${m.kg / max * 100}%` }} /></div></li>)}</ul>}</div>
        <div className="min-w-0"><h3 className="mb-3 text-sm font-semibold">Últimas 8 semanas{r.metaVolume ? `, meta de ${fmt(r.metaVolume)} kg` : ''}</h3>
          <div className="h-48" role="img" aria-label="Volume total por semana nas últimas 8 semanas"><ResponsiveContainer><ComposedChart data={dados} margin={{ top: 6, right: 2, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e8e5f0" /><XAxis dataKey="sem" tickLine={false} axisLine={{ stroke: '#cfc9de' }} tick={{ ...eixo, fontSize: 11 }} interval="preserveStartEnd" minTickGap={14} /><YAxis tickLine={false} axisLine={false} tick={eixo} width={56} tickFormatter={v => fmt(v)} {...escala(Math.max(100, r.metaVolume ?? 0, ...dados.map(d => d.Volume)))} />
            <Tooltip cursor={{ fill: '#efeafc88' }} content={<Dicinha un="kg" />} /><Bar dataKey="Volume" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>{dados.map(d => <Cell key={d.sem} fill={d.atual ? '#7c5cd6' : '#cfc3ee'} />)}</Bar>
            {r.metaVolume && <ReferenceLine y={r.metaVolume} stroke="#6b6780" strokeWidth={1.5} strokeDasharray="6 4" />}</ComposedChart></ResponsiveContainer></div>
          <Tabela colunas={['Semana de', 'Volume (kg)']} linhas={dados.map(d => [d.sem, fmt(d.Volume)])} /></div>
      </div>
      <h3 className="mt-6 mb-1 text-sm font-semibold">Séries por músculo na semana</h3><p className="mb-3 text-sm text-suave">Séries feitas e previstas na ficha. Músculo secundário conta meia série.</p>
      <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{r.seriesMusculo.map(m => <li key={m.musculo}><div className="mb-1 flex justify-between gap-2 text-sm"><span>{m.musculo}</span><b className="shrink-0">{num1(m.feitas)}{m.meta > 0 && ` de ${num1(m.meta)}`}</b></div><Medidor valor={m.feitas} meta={m.meta || m.feitas} altura={8} limite={99} rotulo={`${m.musculo}: ${num1(m.feitas)} de ${num1(m.meta)} séries`} /></li>)}</ul>
    </Cartao>
  )
}
const num1 = (n: number) => fmt(n, n % 1 ? 1 : 0)
export const descreverVolume = (m: { kg: number; reps: number; segundos: number }) =>
  [m.kg > 0 && `${fmt(m.kg)} kg`, m.reps > 0 && `${m.reps} reps`, m.segundos > 0 && `${m.segundos} s`].filter(Boolean).join(' + ') || '0 kg'
