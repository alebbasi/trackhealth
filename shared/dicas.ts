import { escalar, fmt, NOMES } from './calculos.ts'
import type { Alimento, Dica, Macros, Metas, TopAlimento, Troca } from './tipos.ts'

/** Regra: se o nome do alimento casar com `de`, sugere `para`. `fator` = gramas do novo por grama do antigo. */
interface Regra { de: RegExp; nao?: RegExp; para: string; fator?: number; nota: string }
const REGRAS: Regra[] = [
  { de: /batata (frita|chips)|chips/i, para: 'taco:91', fator: 1.3, nota: 'Asse em cubos com páprica e pouco azeite.' },
  { de: /mandioca, frita/i, para: 'taco:129', nota: 'Cozida e dourada na frigideira antiaderente.' },
  { de: /pastel|coxinha|croquete|empada|quibe|esfirra|salgad/i, para: 'taco:52', fator: 0.6, nota: 'Se rechear com 50 g de frango desfiado, some cerca de 80 kcal.' },
  { de: /milanesa|empanad/i, para: 'taco:410', nota: 'Mesmo filé, só na grelha.' },
  { de: /frango.*com pele|\basa\b/i, para: 'taco:413', nota: 'Tire a pele antes de comer.' },
  { de: /ovo.*frito/i, para: 'taco:488', nota: 'Cozido ou mexido na frigideira antiaderente, sem óleo.' },
  { de: /lingui[cç]a|salsicha|mortadela|salame|bacon|toucinho|presunto|hamb[uú]rguer/i, para: 'taco:410', nota: 'Embutidos somam gordura e sódio. Deixe frango pronto na geladeira.' },
  { de: /picanha|costela|cupim|contrafil[eé]|contra-fil[eé]|com gordura|fraldinha|ac[eé]m|carne mo[ií]da/i, para: 'taco:377', nota: 'Patinho está no seu plano e tem bem menos gordura.' },
  { de: /mu[cç]arela|prato$|parmes|provolone|cheddar|queijo pasteurizado|requeij|cream cheese/i, para: 'app:cottage', nota: 'Também vale ricota temperada com ervas.' },
  { de: /creme de leite|chantil/i, para: 'taco:449', nota: 'Iogurte desnatado engrossa molhos fora do fogo.' },
  { de: /^(maionese|manteiga|margarina)/i, para: 'app:cottage', fator: 2, nota: 'Use como pasta no pão e nos sanduíches.' },
  { de: /iogurte.*(sabor|integral|morango)|bebida l[aá]ctea|leite fermentado/i, para: 'taco:449', nota: 'Bata com meia fruta para adoçar.' },
  { de: /leite.*integral/i, para: 'ibge:7903601-99', nota: 'Mesma proteína, quase sem gordura.' },
  { de: /refrigerante|refresco|isot[oô]nic/i, nao: /zero|light|diet/i, para: 'app:refri-zero', nota: 'Água com gás, gelo e limão também resolve.' },
  { de: /suco/i, para: 'taco:214', fator: 0.55, nota: 'A fruta inteira tem fibra e sacia mais que o suco.' },
  { de: /cerveja|vinho|cacha[cç]a|vodka|caipirinha|drink/i, para: 'app:refri-zero', nota: 'Intercale cada dose com água e combine um limite antes de sair.' },
  { de: /leite condensado|doce de leite|a[cç][uú]car|mel$|geleia|brigadeiro|pudim|quindim|cocada|sorvete|\bbolo\b|brownie|biscoito|bolacha|\bbala|achocolatado/i, para: 'taco:239', fator: 1.5, nota: 'Morango com iogurte desnatado mata a vontade de doce.' },
  { de: /chocolate/i, para: 'taco:239', fator: 4, nota: 'Ou fique com 1 a 2 quadradinhos do meio amargo depois do almoço.' },
  { de: /macarr[aã]o instant/i, para: 'ibge:6503401-99', fator: 1.4, nota: 'Com molho de tomate e frango desfiado.' },
  { de: /p[aã]o (franc|de queijo|doce|de sal)|torrada|croissant/i, para: 'taco:52', nota: 'Mais fibra para a mesma quantidade de pão.' },
  { de: /a[cç]a[ií] com|a[cç]a[ií],? .*xarope/i, para: 'taco:168', nota: 'Polpa pura batida com banana, sem xarope.' },
  { de: /farofa|farinha de mandioca/i, para: 'app:salada', fator: 2, nota: 'Dá volume ao prato com muito menos caloria.' },
  { de: /pizza|lasanha|hot dog|cachorro|x-/i, para: 'taco:542', nota: 'Macarrão com carne moída magra e molho de tomate.' },
  { de: /arroz branco|arroz, |macarr[aã]o|nhoque/i, para: 'taco:88', nota: 'Troca prevista no seu plano.' },
  { de: /tapioca/i, para: 'taco:52', fator: 0.8, nota: 'O pão integral traz fibra e proteína.' },
]

/** Alimentos do próprio plano em que o ajuste é a porção, não a troca. */
const PORCAO: { de: RegExp; gramas: number }[] = [
  { de: /^(azeite|[oó]leo)/i, gramas: 8 }, { de: /^(castanha|am[eê]ndoa|nozes|amendoim)/i, gramas: 15 },
  { de: /^arroz/i, gramas: 120 }, { de: /batata-doce/i, gramas: 200 }, { de: /p[aã]o de forma integral/i, gramas: 50 },
  { de: /^aveia/i, gramas: 30 }, { de: /^feij[aã]o-(carioca|preto)/i, gramas: 100 }, { de: /queijo minas/i, gramas: 30 }, { de: /^banana-/i, gramas: 80 },
]

const ROTINA: Record<string, string[]> = {
  kcal: [
    'Monte metade do prato com legumes e salada antes de servir o resto.',
    'Sirva a comida no fogão e leve só o prato para a mesa.',
    'Deixe o lanche do plano na bolsa: iogurte, aveia, maçã e castanha.',
  ],
  g: [
    'Meça o azeite com a colher de sobremesa (8 g) em vez de despejar da garrafa.',
    'Prefira grelhar, assar ou cozinhar. Fritura pode dobrar a gordura do mesmo alimento.',
    'Separe castanhas em porções de 15 g no domingo.',
  ],
  c: [
    'Escolha uma fonte por refeição: arroz, batata ou massa, não duas juntas.',
    'Deixe água ou água com gás à mão no horário em que costuma tomar algo doce.',
    'Porcione arroz e feijão no preparo de domingo e quarta, como no plano.',
  ],
  p: [
    'Volte para as porções do plano: 120 g de frango ou 100 g de patinho por refeição.',
    'Se já comeu proteína em todas as refeições, o whey do lanche pode sair.',
    'Use o espaço para legumes, feijão e frutas, que ajudam nas fibras.',
  ],
}
const LIMITE = { kcal: 1.05, p: 1.15, c: 1.05, g: 1.05 } as const
const un = (k: keyof Macros) => (k === 'kcal' ? 'kcal' : 'g')

export function acharTroca(item: TopAlimento, macro: 'kcal' | 'p' | 'c' | 'g', alimento: (id: string) => Alimento | undefined): Troca | null {
  const porVez = item.gramas / Math.max(1, item.vezes)
  const limite = PORCAO.find(p => p.de.test(item.nome))
  if (limite && porVez > limite.gramas * 1.15) {
    const corte = item[macro] / item.vezes * (1 - limite.gramas / porVez)
    if (corte >= (macro === 'kcal' ? 15 : 1.5)) return {
      de: `${item.nome}, ${fmt(porVez)} g`, para: `A mesma comida, ${limite.gramas} g`,
      economia: `−${fmt(corte)} ${un(macro)} por vez`, detalhe: 'É a porção do seu plano. Não precisa cortar, só medir.',
    }
  }
  for (const r of REGRAS) {
    if (!r.de.test(item.nome) || r.nao?.test(item.nome) || r.para === item.alimentoId) continue
    const novo = alimento(r.para)
    if (!novo) continue
    const g = Math.max(5, Math.round(porVez * (r.fator ?? 1) / 5) * 5)
    const ganho = item[macro] / item.vezes - escalar(novo, g)[macro]
    if (ganho < (macro === 'kcal' ? 15 : 1.5)) continue
    return { de: `${item.nome}, ${fmt(porVez)} g`, para: `${novo.nome}, ${fmt(g)} g`, economia: `−${fmt(ganho)} ${un(macro)} por vez`, detalhe: r.nota }
  }
  return null
}

export function gerarDicas(o: {
  media: Macros; metas: Metas; dias: number; top: TopAlimento[]; alimento: (id: string) => Alimento | undefined
  aguaMedia: number; diasAgua: number
}): Dica[] {
  const { media, metas, dias, top } = o
  const dicas: Dica[] = []
  if (dias > 0) {
    if (media.kcal < metas.kcal * 0.7) dicas.push({
      id: 'pouco', tipo: 'cuidado', macro: 'kcal', titulo: 'Você está comendo bem abaixo do plano',
      texto: `A média registrada é ${fmt(media.kcal)} kcal, contra ${fmt(metas.kcal)} do plano. Se faltou registrar algo, complete o dia. Se é isso mesmo, volte às refeições do plano: comer pouco demais atrapalha a energia e o músculo.`,
      culpados: [], trocas: [], rotina: ['Use o botão "Refeição do plano" para montar o dia em um toque.', 'Se a falta de apetite durar, converse com seu médico ou nutricionista.'],
    })
    const acima = (['kcal', 'g', 'c', 'p'] as const).filter(k => metas[k] > 0 && media[k] > metas[k] * LIMITE[k])
      .sort((a, b) => media[b] / metas[b] - media[a] / metas[a])
    for (const k of acima) {
      const total = top.reduce((t, x) => t + x[k], 0) || 1
      const lista = [...top].sort((a, b) => b[k] - a[k]).filter(x => x[k] > 0)
      const trocas: Troca[] = []
      for (const x of lista.slice(0, 12)) {
        const t = acharTroca(x, k, o.alimento)
        if (t && !trocas.some(y => y.para === t.para)) trocas.push(t)
        if (trocas.length === 3) break
      }
      const exc = media[k] - metas[k]
      dicas.push({
        id: 'alto-' + k, tipo: 'excesso', macro: k,
        titulo: `${NOMES[k]}: ${fmt(exc)} ${un(k)} acima da meta por dia`,
        texto: k === 'p'
          ? `Média de ${fmt(media.p)} g para uma meta de ${fmt(metas.p)} g. Não é o excesso mais preocupante, mas ocupa o lugar de outros alimentos.`
          : `Média de ${fmt(media[k])} ${un(k)} para uma meta de ${fmt(metas[k])} ${un(k)}. Comece pelos alimentos que mais pesam.`,
        culpados: lista.slice(0, 3).map(x => ({ nome: x.nome, valor: x[k] / dias, pct: x[k] / total * 100 })),
        trocas, rotina: ROTINA[k],
      })
    }
    if (media.p < metas.p * 0.85 && media.kcal >= metas.kcal * 0.7) dicas.push({
      id: 'pouca-p', tipo: 'falta', macro: 'p', titulo: `Faltam ${fmt(metas.p - media.p)} g de proteína por dia`,
      texto: 'Proteína ajuda a manter músculo durante o déficit e segura a fome.', culpados: [], trocas: [],
      rotina: ['Peito de frango, 100 g: 32 g de proteína.', 'Whey, 20 g no iogurte: 16 g.', 'Dois ovos cozidos: 13 g.'],
    })
    if (media.f < metas.f * 0.8 && media.kcal >= metas.kcal * 0.7) dicas.push({
      id: 'pouca-f', tipo: 'falta', macro: 'f', titulo: `Faltam ${fmt(metas.f - media.f)} g de fibras por dia`,
      texto: 'Aumente aos poucos e mantenha a água em dia.', culpados: [], trocas: [],
      rotina: ['Feijão, 100 g no almoço: 8,5 g de fibra.', 'Aveia, 30 g no lanche: 2,7 g.', 'Pão integral no lugar do branco: 3,4 g em 2 fatias.'],
    })
  }
  if (o.diasAgua > 0 && o.aguaMedia < metas.aguaMl * 0.8) dicas.push({
    id: 'agua', tipo: 'falta', macro: 'agua', titulo: 'A água está abaixo da meta',
    texto: `Média de ${fmt(o.aguaMedia / 1000, 1)} L por dia nesta semana, para uma meta de ${fmt(metas.aguaMl / 1000, 1)} L.`,
    culpados: [], trocas: [],
    rotina: ['Beba 500 ml ao acordar e 500 ml em cada refeição: já são 2,5 L.', 'Deixe uma garrafa de 500 ml à vista. Esvaziou, um toque na régua.'],
  })
  if (!dicas.length && dias > 0) dicas.push({
    id: 'ok', tipo: 'ok', macro: 'kcal', titulo: 'Tudo dentro do plano',
    texto: `Calorias e macros estão na faixa em ${dias} ${dias === 1 ? 'dia registrado' : 'dias registrados'}. Para variar sem sair da meta, use as trocas do plano.`,
    culpados: [], trocas: [], rotina: [],
  })
  return dicas
}
