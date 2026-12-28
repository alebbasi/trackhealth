import { Check, Copy, History, House, Dumbbell, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { fatorDe, fmt, seriesPrevistas, volumePorMusculo, volumeSeries } from '@shared/calculos'
import { curta, DIAS, diaSemana, inicioSemana, semanaDe } from '@shared/datas'
import { LETRAS, MUSCULOS, TREINOS } from '@shared/plano'
import type { Exercicio, Local, Registro, Serie, TipoExercicio, Treino as T } from '@shared/tipos'
import { agir } from '../dados/api'
import { salvarRegistro, useDia, useTreinos, type DadosTreino } from '../dados/ganchos'
import { avisar } from '../ui/avisos'
import { Botao, Campo, Carregando, Cartao, FaixaDias, Folha, Icone, NavegaSemana, Numero, Selecao } from '../ui/base'
import { ArteAcademia, ArteCasa } from '../ui/ilustracoes'
import { Topo } from '../ui/topo'
import { descreverVolume } from './Inicio'

const comecou = (d: DadosTreino, t: T) => d.sessoes.filter(s => s.treino === t && s.registros.some(r => r.feito))

export default function Treino({ local }: { local: Local }) {
  const { dia, hoje, mudar } = useDia(), q = useTreinos(local, dia), pedido = (useLocation().state as { treino?: T } | null)?.treino
  const semana = inicioSemana(dia)
  const [esc, setEsc] = useState<{ semana: string; treino: T | null; data: string } | null>(null), [editando, setEditando] = useState(false), [form, setForm] = useState<Partial<Exercicio> | null>(null)
  const topo = <Topo titulo={local === 'academia' ? 'Treino na academia' : 'Treino em casa'} Arte={local === 'academia' ? ArteAcademia : ArteCasa}
    apoio={local === 'academia' ? 'Descanse de 60 a 90 s e termine cada série sentindo que faria mais 2 ou 3 repetições.' : 'Você só precisa de uma mochila com livros, duas garrafas cheias, uma cadeira firme e uma parede.'}>
    <div className="mt-4 inline-flex rounded-full bg-lilas-fundo p-1">{([['/academia', 'Academia', Dumbbell], ['/casa', 'Em casa', House]] as const).map(([p, n, I]) => <NavLink key={p} to={p} className={({ isActive }) => `flex h-10 items-center gap-2 rounded-full whitespace-nowrap px-4 text-sm font-semibold ${isActive ? 'bg-lilas text-white' : 'text-lilas-escuro'}`}><I size={17} />{n}</NavLink>)}</div>
  </Topo>
  if (!q.data) return <>{topo}<Carregando erro={q.error} tentar={() => q.refetch()} /></>
  const d = q.data
  const dataDe = (t: T) => comecou(d, t).at(-1)?.data ?? d.sessoes.filter(s => s.treino === t).at(-1)?.data ?? d.planejados[t]
  const pendente = (t: T) => !comecou(d, t).length && !d.outras.some(o => o.treino === t) // feito em casa também cumpre o treino, e vice-versa
  const doDia = (x: string) => [...new Set(LETRAS.flatMap(t => comecou(d, t)).filter(s => s.data === x).map(s => s.treino).concat(LETRAS.filter(t => pendente(t) && dataDe(t) === x)))]
  // sem escolha: treino do dia, senão o próximo pendente
  const sugerido = pedido ?? doDia(dia)[0] ?? LETRAS.filter(pendente).sort((a, b) => (dataDe(a) < dataDe(b) ? -1 : 1))[0] ?? 'A'
  const atual = esc?.semana === semana ? esc : { semana, treino: sugerido as T | null, data: dataDe(sugerido) }
  const { treino, data } = atual, ir = (t: T | null, x: string) => { setEsc({ semana, treino: t, data: x }); mudar(x) }
  const exs = d.exercicios.filter(e => e.treino === treino)
  const sessao = d.sessoes.find(s => s.treino === treino && s.data === data), regs = sessao?.registros ?? []
  const extras = regs.filter(r => r.feito && !exs.some(e => e.id === r.exercicioId)) // exercício excluído do plano, mas feito nesta sessão
  const feitos = regs.filter(r => r.feito).length, futuro = data > hoje
  const outra = d.outras.find(o => o.treino === treino)
  async function mover(para: string) {
    try { await agir('POST', '/treinos/mover', { treino, local, de: data, para }); ir(treino, para); avisar(`Treino ${treino} agora é ${DIAS[diaSemana(para)].toLowerCase()}`) } catch (e) { avisar((e as Error).message, { erro: true }) }
  }
  return (
    <>
      {topo}
      <div className="mb-2 flex items-center justify-between"><NavegaSemana /></div>
      <FaixaDias escolhido={data} escolher={x => { const t = doDia(x)[0] ?? null; ir(t, x) }} marca={x => { const ts = doDia(x); return ts.map(t => { const ok = comecou(d, t).some(s => s.data === x); return <span key={t} className={`grid h-5 min-w-5 place-items-center rounded-full px-1 font-bold ${ok ? 'bg-ok-fundo text-ok' : x === data ? 'bg-white/25' : 'bg-lilas-fundo text-lilas-escuro'}`}>{ok ? <span className="flex items-center gap-0.5">{t}<Check size={11} strokeWidth={4} aria-label="feito" /></span> : t}</span> }) }} />
      <div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">{LETRAS.map(t => {
        const on = t === treino, s = d.sessoes.find(x => x.treino === t && x.data === dataDe(t)), n = s?.registros.filter(r => r.feito).length ?? 0, tot = d.exercicios.filter(e => e.treino === t).length
        return <button key={t} type="button" aria-pressed={on} onClick={() => ir(t, dataDe(t))} className={`min-w-0 rounded-3xl p-3 text-left transition-colors sm:p-4 ${on ? 'bg-lilas text-white' : 'bg-white ring-1 ring-linha hover:ring-lilas-claro'}`}>
          <span className="flex items-center justify-between"><span className="text-2xl font-extrabold">{t}</span><span className="text-sm font-semibold">{n}/{tot}</span></span>
          <span className={`mt-1 block text-xs leading-snug font-medium sm:text-sm ${on ? '' : 'text-suave'}`}>{TREINOS[t]}</span></button>
      })}</div>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="min-w-0">
          {!treino ? <Cartao titulo="Dia livre"><p className="mb-4 text-suave">Nenhum treino marcado para {DIAS[diaSemana(data)].toLowerCase()}, {curta(data)}. Quer treinar neste dia? Escolha qual.</p><div className="flex flex-wrap gap-2">{LETRAS.map(t => <Botao key={t} tom="claro" onClick={() => ir(t, data)}>Treino {t}</Botao>)}</div></Cartao> : <>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <Selecao rotulo="Dia deste treino" className="min-w-0 flex-1 sm:max-w-56" value={data} onChange={e => mover(e.target.value)}>{semanaDe(dia).map((x, i) => <option key={x} value={x}>{DIAS[i]}, {curta(x)}</option>)}</Selecao>
              <Botao pequeno tom={editando ? 'cheio' : 'linha'} onClick={() => setEditando(!editando)}>{editando ? <Check size={16} /> : <Pencil size={16} />}{editando ? 'Concluir edição' : 'Editar exercícios'}</Botao>
            </div>
            {outra && <p className="mb-3 rounded-2xl bg-ok-fundo px-4 py-3 text-sm font-medium text-ok">Você já fez o treino {treino} {outra.local === 'casa' ? 'em casa' : 'na academia'} em {curta(outra.data)}.</p>}
            {futuro && <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-lilas-fundo px-4 py-3 text-sm font-medium"><span>Este treino está marcado para {DIAS[diaSemana(data)].toLowerCase()}.</span>{semana === inicioSemana(hoje) && <Botao pequeno onClick={() => mover(hoje)}>Fazer hoje</Botao>}</div>}
            <ul className="grid gap-3">{exs.map(e => <LinhaExercicio key={`${e.id}|${data}`} e={e} reg={regs.find(r => r.exercicioId === e.id)} ultima={d.ultimas[e.id]} nSeries={seriesPrevistas(e, d.semanasIniciais)} travado={futuro} editando={editando} editar={() => setForm(e)} salvar={(s, f) => salvarRegistro(local, treino, data, e, s, f)} />)}</ul>
            {extras.length > 0 && <p className="mt-3 text-sm text-suave">Também feito nesta sessão, fora do plano atual: {extras.map(x => x.nome).join(', ')}.</p>}
            {editando && <Botao tom="claro" className="mt-3 w-full" onClick={() => setForm({ local, treino })}><Plus size={18} />Adicionar exercício</Botao>}
          </>}
        </div>
        <aside className="grid gap-4 lg:sticky lg:top-6">
          {treino && <PainelVolume titulo={`Volume do treino ${treino}`} apoio={`${feitos} de ${Math.max(exs.length, feitos)} exercícios feitos`} regs={regs} vazio="O volume aparece conforme você marca os exercícios." />}
          <PainelVolume titulo="Acumulado na semana" apoio={local === 'academia' ? 'Só academia. O Início soma tudo.' : 'Só em casa. O Início soma tudo.'} regs={d.sessoes.flatMap(s => s.registros)} vazio="Nada registrado nesta semana ainda." />
          <p className="px-1 text-xs text-suave">Pare e procure atendimento se tiver dor forte, tontura, falta de ar fora do normal ou inchaço repentino em uma perna.</p>
        </aside>
      </div>
      {form && <FormExercicio inicial={form} fechar={() => setForm(null)} />}
    </>
  )
}

function PainelVolume({ titulo, apoio, regs, vazio }: { titulo: string; apoio: string; regs: Registro[]; vazio: string }) {
  const m = volumePorMusculo(regs), total = m.reduce((t, x) => t + x.kg, 0), max = Math.max(1, ...m.map(x => x.kg))
  return <Cartao titulo={titulo} apoio={apoio}>{!m.length ? <p className="text-sm text-suave">{vazio}</p> : <>
    <p className="mb-4"><span className="text-4xl font-extrabold">{fmt(total)}</span> <span className="text-suave">kg no total</span></p>
    <ul className="grid gap-3">{m.map(x => <li key={x.musculo}><div className="mb-1 flex justify-between gap-2 text-sm"><span>{x.musculo}</span><b className="shrink-0">{descreverVolume(x)}</b></div><div className="h-2"><div className="h-full rounded-r bg-lilas transition-[width]" style={{ width: `${x.kg / max * 100}%` }} /></div></li>)}</ul></>}</Cartao>
}

const alvo = (e: Exercicio) => `${e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin} a ${e.repsMax}`} ${e.tipo === 'tempo' ? 's' : 'reps'}${e.porLado ? ' por lado' : ''}`
function LinhaExercicio({ e, reg, ultima, nSeries, travado, editando, editar, salvar }: {
  e: Exercicio; reg?: Registro; ultima?: { data: string; series: Serie[] }; nSeries: number; travado: boolean; editando: boolean; editar: () => void; salvar: (s: Serie[], feito: boolean) => void
}) {
  // sem registro, já sugere a última carga usada
  const inicial = (): Serie[] => Array.from({ length: nSeries }, (_, i) => {
    const u = ultima?.series[Math.min(i, ultima.series.length - 1)]
    return { reps: e.tipo === 'tempo' ? 0 : u?.reps || e.repsMax, kg: e.tipo === 'tempo' ? 0 : u?.kg ?? 0, segundos: e.tipo === 'tempo' ? u?.segundos || e.repsMax : 0 }
  })
  const series = reg?.series.length ? reg.series : inicial(), feito = !!reg?.feito, fator = reg?.fator ?? fatorDe(e), vol = volumeSeries(e.tipo, fator, series)
  const mudar = (i: number, k: keyof Serie, v: number) => {
    const antigo = series[i][k]
    // na primeira série, repete o valor nas de baixo que ainda estavam iguais
    salvar(series.map((s, j) => (j === i || (i === 0 && s[k] === antigo) ? { ...s, [k]: v } : s)), feito)
  }
  const campo = 'h-12 w-full min-w-0 rounded-xl bg-white text-center text-lg font-bold ring-1 ring-[#cfc9de] focus:ring-2 focus:ring-lilas focus:outline-none disabled:opacity-60'
  const passo = (i: number, n: number) => mudar(i, 'kg', Math.max(0, Math.round((series[i].kg + n) * 10) / 10))
  return (
    <li className={`rounded-3xl p-4 transition-colors sm:p-5 ${feito ? 'bg-lilas-fundo' : 'bg-white ring-1 ring-linha'}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1"><h3 className="text-lg leading-tight font-bold">{e.nome}</h3><p className="mt-1 text-sm text-suave">{e.musculo}, {nSeries} {nSeries === 1 ? 'série' : 'séries'} de {alvo(e)}{e.halteres && ', peso de um lado'}</p></div>
        {editando ? <Icone rotulo={`Editar ${e.nome}`} onClick={editar} className="bg-lilas-fundo"><Pencil size={18} /></Icone> :
          <button type="button" role="checkbox" aria-checked={feito} aria-label={`${e.nome} feito`} disabled={travado} onClick={() => salvar(series, !feito)} className={`grid size-12 shrink-0 place-items-center rounded-full transition-all active:scale-90 disabled:opacity-40 ${feito ? 'bg-lilas text-white' : 'bg-white text-lilas-claro ring-2 ring-lilas-claro hover:text-lilas hover:ring-lilas'}`}><Check size={24} strokeWidth={3} /></button>}
      </div>
      {e.comoFazer && <details className="mt-2 text-sm"><summary className="w-fit cursor-pointer font-semibold text-lilas-escuro">Como fazer</summary><p className="mt-1.5">{e.comoFazer}</p></details>}
      <div className={`mt-4 grid items-center gap-2 text-sm ${e.tipo === 'tempo' ? 'grid-cols-[2.5rem_1fr_2.75rem] max-w-60' : 'grid-cols-[2.5rem_minmax(8.5rem,1.6fr)_1fr_2.75rem] max-w-md'}`}>
        <span className="text-suave">Série</span>{e.tipo !== 'tempo' && <span className="text-center text-suave">{e.tipo === 'corporal' ? 'Carga extra (kg)' : 'Carga (kg)'}</span>}<span className="text-center text-suave">{e.tipo === 'tempo' ? 'Segundos' : 'Reps'}</span><span />
        {series.map((s, i) => [
          <span key={`n${i}`} className="text-center text-base font-bold">{i + 1}</span>,
          e.tipo !== 'tempo' && <div key={`k${i}`} className="flex min-w-0 items-center gap-1"><button type="button" aria-label={`Diminuir carga da série ${i + 1}`} disabled={travado || !s.kg} onClick={() => passo(i, -1)} className="grid h-12 w-9 shrink-0 place-items-center rounded-xl text-lilas-escuro hover:bg-lilas/10 disabled:opacity-30"><Minus size={17} /></button><Numero aria-label={`Carga da série ${i + 1} em kg`} valor={s.kg} max={1000} casas={1} mudar={v => mudar(i, 'kg', v)} className={campo} /><button type="button" aria-label={`Aumentar carga da série ${i + 1}`} disabled={travado} onClick={() => passo(i, 1)} className="grid h-12 w-9 shrink-0 place-items-center rounded-xl text-lilas-escuro hover:bg-lilas/10 disabled:opacity-30"><Plus size={17} /></button></div>,
          <Numero key={`r${i}`} aria-label={e.tipo === 'tempo' ? `Segundos da série ${i + 1}` : `Repetições da série ${i + 1}`} valor={e.tipo === 'tempo' ? s.segundos : s.reps} casas={0} max={e.tipo === 'tempo' ? 3600 : 500} mudar={v => mudar(i, e.tipo === 'tempo' ? 'segundos' : 'reps', v)} className={campo} />,
          <Icone key={`x${i}`} rotulo={`Remover série ${i + 1}`} disabled={travado || series.length === 1} onClick={() => salvar(series.filter((_, j) => j !== i), feito)}><Trash2 size={16} /></Icone>,
        ])}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Botao tom="texto" pequeno className="-ml-3" disabled={travado || series.length >= 12} onClick={() => salvar([...series, { ...series[series.length - 1] }], feito)}><Copy size={15} />Mais uma série</Botao>
        <p className="text-sm">{e.tipo === 'tempo' ? <><b>{series.reduce((t, s) => t + s.segundos, 0)} s</b> no total</> : vol > 0 ? <><b className="text-base">{fmt(vol)} kg</b> {feito ? 'de volume' : 'ao marcar como feito'}</> : <><b>{series.reduce((t, s) => t + s.reps, 0) * (e.porLado ? 2 : 1)} reps</b>{e.tipo === 'carga' && ', informe a carga para somar volume'}</>}</p>
      </div>
      {ultima && <p className="mt-1 flex items-center gap-1.5 text-xs text-suave"><History size={13} />Última vez, {curta(ultima.data)}: {resumoSeries(ultima.series, e.tipo)}</p>}
    </li>
  )
}
function resumoSeries(series: Serie[], tipo: TipoExercicio) {
  const l = series.map(s => tipo === 'tempo' ? `${s.segundos} s` : s.kg ? `${fmt(s.kg, s.kg % 1 ? 1 : 0)} kg × ${s.reps}` : `${s.reps} reps`)
  return new Set(l).size === 1 && l.length > 1 ? `${l.length} séries de ${l[0]}` : l.join(', ')
}

function FormExercicio({ inicial, fechar }: { inicial: Partial<Exercicio>; fechar: () => void }) {
  const [e, setE] = useState({ nome: '', musculo: 'Glúteos', tipo: 'carga' as TipoExercicio, porLado: false, halteres: false, series: 3, repsMin: 10, repsMax: 12, comoFazer: '', ...inicial }), [erro, setErro] = useState('')
  const por = (x: Partial<typeof e>) => setE({ ...e, ...x })
  const fazer = async (f: () => Promise<unknown>, m: string) => { try { await f(); avisar(m); fechar() } catch (x) { setErro((x as Error).message) } }
  return (
    <Folha titulo={inicial.id ? 'Editar exercício' : 'Novo exercício'} fechar={fechar} rodape={<div className="flex gap-2">{inicial.id && <Botao tom="linha" onClick={() => fazer(() => agir('DELETE', '/exercicios/' + inicial.id), 'Exercício excluído. O histórico foi mantido.')}><Trash2 size={17} />Excluir</Botao>}<Botao className="flex-1" disabled={!e.nome.trim()} onClick={() => fazer(() => agir('POST', '/exercicios', e), 'Exercício salvo')}>Salvar exercício</Botao></div>}>
      <div className="grid gap-4">
        <Campo rotulo="Nome"><input className="campo" maxLength={80} value={e.nome} onChange={x => por({ nome: x.target.value })} /></Campo>
        <Selecao rotulo="Músculo principal" value={e.musculo} onChange={x => por({ musculo: x.target.value })}>{MUSCULOS.map(m => <option key={m}>{m}</option>)}</Selecao>
        <Selecao rotulo="Como contar" value={e.tipo} onChange={x => por({ tipo: x.target.value as TipoExercicio })}><option value="carga">Com carga em kg</option><option value="corporal">Peso do corpo ou elástico</option><option value="tempo">Por tempo</option></Selecao>
        <div className="grid grid-cols-2 gap-3"><Campo rotulo={e.tipo === 'tempo' ? 'Segundos, de' : 'Repetições, de'}><Numero className="campo" casas={0} max={600} valor={e.repsMin} mudar={v => por({ repsMin: v })} /></Campo><Campo rotulo="até"><Numero className="campo" casas={0} max={600} valor={e.repsMax} mudar={v => por({ repsMax: v })} /></Campo></div>
        <Campo rotulo="Séries" ajuda="Nas semanas 1 e 2 o app sugere 2."><Numero className="campo" casas={0} max={12} valor={e.series} mudar={v => por({ series: v })} /></Campo>
        {e.tipo !== 'tempo' && <>{([['porLado', 'Repetições por lado', 'O app conta os dois lados.'], ['halteres', 'Um peso em cada mão', 'Digite o peso de um; o app dobra.']] as const).map(([k, n, a]) => <label key={k} className="flex items-center gap-3 rounded-2xl bg-white p-4"><input type="checkbox" className="size-5 accent-lilas" checked={e[k]} onChange={x => por({ [k]: x.target.checked })} /><span><span className="block font-semibold">{n}</span><span className="text-sm text-suave">{a}</span></span></label>)}</>}
        <Campo rotulo="Como fazer (opcional)"><textarea className="campo !h-24 py-3" maxLength={500} value={e.comoFazer} onChange={x => por({ comoFazer: x.target.value })} /></Campo>
        {erro && <p role="alert" className="text-sm font-medium text-alerta">{erro}</p>}
      </div>
    </Folha>
  )
}
