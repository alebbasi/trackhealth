import { Download, LogOut, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { fmt, gastoBase } from '@shared/calculos'
import { DIAS } from '@shared/datas'
import { METAS_PLANO, TREINOS } from '@shared/plano'
import type { Metas, Perfil, Treino } from '@shared/tipos'
import { NO_CLAUDE } from '../dados/ambiente'
import { agir, esquecerTudo, ler, useSincronia } from '../dados/api'
import { useAjustes, useDia, type Ajustes as Dados } from '../dados/ganchos'
import { avisar } from '../ui/avisos'
import { Botao, Campo, Carregando, Cartao, Folha, Numero, Selecao } from '../ui/base'
import { Topo } from '../ui/topo'

export default function Ajustes() {
  const { hoje } = useDia(), q = useAjustes(hoje)
  return <><Topo titulo="Ajustes" apoio="Mudanças valem de hoje em diante. As semanas passadas continuam com as metas da época." />{q.data ? <Formulario key={JSON.stringify(q.data)} d={q.data} hoje={hoje} /> : <Carregando erro={q.error} tentar={() => q.refetch()} />}</>
}
const FATORES = [[1.2, 'Pouquíssimo movimento'], [1.3, 'Trabalho parado, com pequenas caminhadas'], [1.4, 'Em pé boa parte do dia'], [1.5, 'Trabalho com bastante movimento']] as const

function Formulario({ d, hoje }: { d: Dados; hoje: string }) {
  const [p, setP] = useState<Perfil>(d.perfil), [m, setM] = useState<Metas>(d.metas), [dias, setDias] = useState(d.dias), [erro, setErro] = useState(''), [sair, setSair] = useState(false), [arq, setArq] = useState<unknown>(null)
  const { pendentes } = useSincronia(), entrada = useRef<HTMLInputElement>(null), macros = m.p * 4 + m.c * 4 + m.g * 9, base = gastoBase(p)
  const num = (k: keyof Metas, rotulo: string, casas = 0, max = 9999) => <Campo rotulo={rotulo}><Numero className="campo" casas={casas} max={max} valor={m[k]} mudar={v => setM({ ...m, [k]: v })} /></Campo>
  async function salvar() {
    setErro('')
    try { await agir('PUT', '/ajustes', { hoje, perfil: p, dias, metas: { ...m, volumeKg: m.volumeKg || null } }); avisar('Ajustes salvos') } catch (e) { setErro((e as Error).message) }
  }
  async function baixar() {
    if (NO_CLAUDE) {
      try {
        const d = await (window as any).claude?.use('downloads')
        if (!d) return avisar('Baixar arquivos não está disponível aqui.', { erro: true })
        await d.save({ filename: `trackhealth-${hoje}.json`, data: JSON.stringify(await ler('/backup')) })
      } catch (e) { if ((e as { code?: string }).code !== 'declined') avisar('O backup não foi baixado. Tente de novo.', { erro: true }) }
      return
    }
    try { const b = await ler('/backup'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' })); a.download = `trackhealth-${hoje}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) } catch (e) { avisar((e as Error).message, { erro: true }) }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <Cartao titulo="Metas do dia" lado={<Botao pequeno tom="texto" onClick={() => setM({ ...m, ...METAS_PLANO })}>Usar as do plano</Botao>}>
        <div className="grid grid-cols-2 gap-4">{num('kcal', 'Calorias (kcal)')}{num('p', 'Proteína (g)')}{num('c', 'Carboidrato (g)')}{num('g', 'Gordura (g)')}{num('f', 'Fibras (g)')}<Campo rotulo="Água (L)"><Numero className="campo" valor={m.aguaMl / 1000} max={6} mudar={v => setM({ ...m, aguaMl: Math.round(v * 1000) })} /></Campo></div>
        <p className={`mt-3 text-sm ${Math.abs(macros - m.kcal) > m.kcal * 0.05 ? 'font-medium text-alerta' : 'text-suave'}`}>Os macros somam {fmt(macros)} kcal{Math.abs(macros - m.kcal) > m.kcal * 0.05 ? ', diferente da meta de calorias.' : '.'}</p>
      </Cartao>
      <Cartao titulo="Metas de treino"><div className="grid grid-cols-2 gap-4">{num('diasAno', 'Dias no ano', 0, 366)}{num('cardioMin', 'Cardio por semana (min)', 0, 2000)}<div className="col-span-2"><Campo rotulo="Volume por semana (kg)" ajuda="Em branco, o app usa a média das últimas 4 semanas + 5%."><Numero className="campo" casas={0} max={500000} vazio="Automático" valor={m.volumeKg} mudar={v => setM({ ...m, volumeKg: v || null })} /></Campo></div>
        {(['A', 'B', 'C'] as Treino[]).map(t => <Selecao key={t} className="col-span-2" rotulo={`Treino ${t}: ${TREINOS[t]}`} value={dias[t]} onChange={e => setDias({ ...dias, [t]: +e.target.value })}>{DIAS.map((x, i) => <option key={x} value={i}>{x}</option>)}</Selecao>)}</div></Cartao>
      <Cartao titulo="Sobre você" apoio="Usado para estimar as calorias gastas"><div className="grid grid-cols-2 gap-4"><div className="col-span-2"><Campo rotulo="Seu nome (opcional)"><input className="campo" maxLength={40} value={p.nome} onChange={e => setP({ ...p, nome: e.target.value })} /></Campo></div>
        <Campo rotulo="Idade"><Numero className="campo" casas={0} max={110} valor={p.idade} mudar={v => setP({ ...p, idade: v })} /></Campo><Campo rotulo="Altura (cm)"><Numero className="campo" casas={0} max={230} valor={p.alturaCm} mudar={v => setP({ ...p, alturaCm: v })} /></Campo><Campo rotulo="Peso (kg)"><Numero className="campo" max={350} valor={p.pesoKg} mudar={v => setP({ ...p, pesoKg: v })} /></Campo>
        <Selecao className="col-span-2" rotulo="Seu dia fora do treino" value={p.fator} onChange={e => setP({ ...p, fator: +e.target.value })}>{FATORES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Selecao></div>
        <p className="mt-4 rounded-2xl bg-lilas-fundo p-4 text-sm">Gasto estimado sem treino: <b>{fmt(base)} kcal por dia</b>. Fórmula de Mifflin-St Jeor. É uma estimativa e não substitui avaliação de nutricionista.</p></Cartao>
      <Cartao titulo="Seus dados" apoio="Baixe uma cópia de vez em quando"><div className="flex flex-wrap gap-2"><Botao tom="claro" pequeno onClick={baixar}><Download size={16} />Baixar backup</Botao><Botao tom="linha" pequeno onClick={() => entrada.current?.click()}><Upload size={16} />Restaurar backup</Botao>{!NO_CLAUDE && <Botao tom="linha" pequeno onClick={() => setSair(true)}><LogOut size={16} />Sair</Botao>}</div>
        <input ref={entrada} type="file" accept="application/json,.json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setArq(JSON.parse(await f.text())) } catch { avisar('Este arquivo não é um backup do TrackHealth.', { erro: true }) } }} /></Cartao>
      <div className="lg:col-span-2">{erro && <p role="alert" className="mb-3 rounded-xl bg-alerta-fundo px-4 py-3 font-medium text-alerta">{erro}</p>}<Botao className="w-full sm:w-auto" onClick={salvar}>Salvar ajustes</Botao></div>
      {arq !== null && <Folha titulo="Restaurar backup?" fechar={() => setArq(null)} rodape={<div className="flex gap-2"><Botao tom="linha" onClick={() => setArq(null)}>Cancelar</Botao><Botao className="flex-1" onClick={async () => { try { await agir('POST', '/backup', arq); avisar('Backup restaurado') } catch (e) { avisar((e as Error).message, { erro: true }) } setArq(null) }}>Restaurar e substituir</Botao></div>}><p>Tudo o que está no app será substituído pelo conteúdo do arquivo. Baixe um backup atual antes se quiser guardar os dados de agora.</p></Folha>}
      {sair && <Folha titulo="Sair do TrackHealth?" fechar={() => setSair(false)} rodape={<div className="flex gap-2"><Botao tom="linha" onClick={() => setSair(false)}>Ficar</Botao><Botao className="flex-1" onClick={async () => { try { await agir('POST', '/acesso/sair'); esquecerTudo(); location.href = '/' } catch (e) { avisar((e as Error).message, { erro: true }) } }}>Sair</Botao></div>}><p>{pendentes ? `Há ${pendentes} registros ainda não enviados que serão perdidos. Conecte à internet antes de sair.` : 'Seus dados continuam salvos. Você vai precisar da senha para entrar de novo.'}</p></Folha>}
    </div>
  )
}
