import { Bike, Info, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { CARDIOS, fmt, INTENSIDADES, kcalCardio } from '@shared/calculos'
import { curta, DIAS, DIAS3, diaSemana, semanaDe } from '@shared/datas'
import type { Intensidade } from '@shared/tipos'
import { adicionarCardio, nomeCardio, removerCardio, useCardio, useDia } from '../dados/ganchos'
import { avisar } from '../ui/avisos'
import { Botao, Carregando, Cartao, Icone, Medidor, NavegaSemana, Selecao } from '../ui/base'
import { ArteCardio } from '../ui/ilustracoes'
import { Topo } from '../ui/topo'

const MINUTOS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 105, 120, 150, 180]
export default function Cardio() {
  const { dia, hoje, mudar } = useDia(), q = useCardio(dia)
  const [tipo, setTipo] = useState('caminhada'), [min, setMin] = useState(20), [int, setInt] = useState<Intensidade>('moderada')
  const topo = <Topo titulo="Cardio" Arte={ArteCardio} apoio="Seu plano prevê 20 minutos por sessão, em ritmo moderado e sem saltos. Cardio em dia sem treino também conta para os 180 dias." />
  if (!q.data) return <>{topo}<Carregando erro={q.error} tentar={() => q.refetch()} /></>
  const { itens, metas } = q.data, c = CARDIOS.find(x => x.id === tipo)!, dias = semanaDe(dia).filter(d => d <= hoje), total = itens.reduce((t, x) => t + x.minutos, 0), kcal = itens.reduce((t, x) => t + x.kcal, 0)
  const data = dias.includes(dia) ? dia : dias.at(-1), max = Math.max(30, ...semanaDe(dia).map(d => itens.filter(x => x.data === d).reduce((t, x) => t + x.minutos, 0)))
  return (
    <>
      {topo}
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Cartao titulo="Registrar cardio">
          {!data ? <p className="text-suave">Esta semana ainda não chegou. Volte para a semana atual para registrar.</p> : <div className="grid gap-4">
            <Selecao rotulo="Qual cardio você fez?" value={tipo} onChange={e => setTipo(e.target.value)}>{([['plano', 'No seu plano'], ['outros', 'Outros'], ['fora', 'Fora do seu plano']] as const).map(([g, n]) => <optgroup key={g} label={n}>{CARDIOS.filter(x => x.grupo === g).map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup>)}</Selecao>
            <div className="grid grid-cols-2 gap-3"><Selecao rotulo="Quanto tempo?" value={min} onChange={e => setMin(+e.target.value)}>{MINUTOS.map(m => <option key={m} value={m}>{m} min</option>)}</Selecao><Selecao rotulo="Intensidade" value={int} onChange={e => setInt(e.target.value as Intensidade)}>{INTENSIDADES.map(i => <option key={i.id} value={i.id}>{i.nome}</option>)}</Selecao></div>
            <Selecao rotulo="Quando?" value={data} onChange={e => mudar(e.target.value)}>{dias.map(d => <option key={d} value={d}>{d === hoje ? 'Hoje' : DIAS[diaSemana(d)]}, {curta(d)}</option>)}</Selecao>
            <p className="flex gap-2 text-sm text-suave"><Info size={17} className="mt-0.5 shrink-0" />{INTENSIDADES.find(i => i.id === int)!.dica}</p>
            {c.grupo === 'fora' && <p className="rounded-xl bg-alerta-fundo px-4 py-3 text-sm font-medium text-alerta">Fora do seu plano, que pede cardio sem saltos. Converse com quem acompanha você antes de incluir na rotina.</p>}
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-lilas-fundo p-4"><p><span className="text-3xl font-extrabold">{fmt(kcalCardio(tipo, int, min, metas.pesoKg))}</span> <span className="text-sm">kcal estimadas</span></p><Botao onClick={() => { adicionarCardio({ data, tipo, minutos: min, intensidade: int }, metas.pesoKg); avisar(`${c.nome}, ${min} min registrados`) }}>Registrar</Botao></div>
          </div>}
        </Cartao>
        <Cartao titulo="Sua semana" lado={<NavegaSemana />}>
          <div className="mb-3 flex items-end justify-between gap-3"><p><span className="text-4xl font-extrabold">{total}</span> <span className="text-suave">{metas.cardioMin ? `de ${metas.cardioMin} min` : 'min'}</span></p><p className="text-right text-sm"><b className="text-base">{fmt(kcal)} kcal</b><br /><span className="text-suave">gastas em cardio</span></p></div>
          {metas.cardioMin > 0 && <Medidor valor={total} meta={metas.cardioMin} limite={99} altura={10} rotulo={`${total} de ${metas.cardioMin} minutos`} />}
          <div className="mt-6 grid grid-cols-7 gap-2" role="img" aria-label="Minutos de cardio por dia">{semanaDe(dia).map((d, i) => { const m = itens.filter(x => x.data === d).reduce((t, x) => t + x.minutos, 0); return <div key={d} className="text-center text-xs"><div className="flex h-24 flex-col items-center justify-end border-b border-linha"><span className="mb-1 font-bold">{m || ''}</span><div className="w-6 rounded-t bg-lilas" style={{ height: `${m / max * 74}%` }} /></div><span className="mt-1 block text-suave">{DIAS3[i]}</span></div> })}</div>
          <ul className="mt-5 divide-y divide-linha">{!itens.length && <li className="py-3 text-suave">Nenhum cardio nesta semana. Que tal 20 minutos de caminhada?</li>}{itens.map(x => (
            <li key={x.id} className="flex items-center gap-3 py-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-lilas-fundo text-lilas-escuro"><Bike size={18} /></span><div className="min-w-0 flex-1"><p className="truncate font-semibold">{nomeCardio(x.tipo)}</p><p className="text-sm text-suave">{DIAS3[diaSemana(x.data)]}, {x.minutos} min, {INTENSIDADES.find(i => i.id === x.intensidade)?.nome.toLowerCase()}</p></div><b className="text-sm">{fmt(x.kcal)} kcal</b>
              <Icone rotulo="Excluir cardio" onClick={() => { removerCardio(x); avisar('Cardio excluído', { acao: { nome: 'Desfazer', fazer: () => adicionarCardio({ data: x.data, tipo: x.tipo, minutos: x.minutos, intensidade: x.intensidade }, metas.pesoKg) } }) }}><Trash2 size={17} /></Icone></li>
          ))}</ul>
        </Cartao>
      </div>
    </>
  )
}
