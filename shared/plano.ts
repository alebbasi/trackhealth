import type { Exercicio, Local, Metas, Refeicao, Treino, TipoExercicio } from './tipos.ts'

export const MUSCULOS = ['Costas', 'Peito', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Posterior de coxa', 'Lombar', 'Panturrilhas', 'Glúteos', 'Quadríceps', 'Adutores', 'Corpo todo']
export const TREINOS: Record<Treino, string> = {
  A: 'Superiores e abdômen', B: 'Posteriores e panturrilhas', C: 'Glúteos e um pouco de quadríceps',
}
export const REFEICOES: { id: Refeicao; nome: string; kcal: number }[] = [
  { id: 'cafe', nome: 'Café da manhã', kcal: 440 }, { id: 'almoco', nome: 'Almoço', kcal: 530 },
  { id: 'lanche', nome: 'Lanche', kcal: 440 }, { id: 'jantar', nome: 'Jantar', kcal: 480 },
  { id: 'extra', nome: 'Outros', kcal: 0 },
]
export const METAS_PLANO: Metas = {
  kcal: 1890, p: 144, c: 202, g: 57, f: 30, aguaMl: 3500, diasAno: 180, pesoKg: 70, baseKcal: 1846, volumeKg: null, cardioMin: 60,
}
/** Valores de exemplo. Os reais vêm de PERFIL_INICIAL ou da tela Ajustes e ficam só no banco. */
export const PERFIL_PLANO = { nome: '', idade: 30, alturaCm: 165, pesoKg: 70, fator: 1.3 }
export const DIAS_PADRAO: Record<Treino, number> = { A: 0, B: 2, C: 4 }

type L = [string, string, TipoExercicio, number, number, ('lado' | 'halteres')?, string?]
const monta = (local: Local, treino: Treino, linhas: L[]): Exercicio[] =>
  linhas.map(([nome, musculo, tipo, repsMin, repsMax, extra, comoFazer = ''], i) => ({
    id: `${local}-${treino}-${i + 1}`, local, treino, nome, musculo, tipo, repsMin, repsMax,
    porLado: extra === 'lado', halteres: extra === 'halteres', comoFazer, ordem: i,
  }))

export const EXERCICIOS: Exercicio[] = [
  ...monta('academia', 'A', [
    ['Puxada frontal', 'Costas', 'carga', 10, 12], ['Supino na máquina', 'Peito', 'carga', 10, 12],
    ['Remada baixa', 'Costas', 'carga', 10, 12], ['Desenvolvimento com halteres', 'Ombros', 'carga', 10, 12, 'halteres'],
    ['Rosca direta', 'Bíceps', 'carga', 12, 12], ['Tríceps na polia', 'Tríceps', 'carga', 12, 12],
    ['Dead bug', 'Abdômen', 'corporal', 8, 8, 'lado', 'Deitada de costas, estender braço e perna opostos.'],
  ]),
  ...monta('academia', 'B', [
    ['Mesa flexora', 'Posterior de coxa', 'carga', 10, 12], ['Stiff com halteres', 'Posterior de coxa', 'carga', 10, 12, 'halteres'],
    ['Cadeira flexora', 'Posterior de coxa', 'carga', 12, 12], ['Extensão lombar 45°', 'Lombar', 'corporal', 10, 12],
    ['Panturrilha em pé', 'Panturrilhas', 'carga', 15, 15], ['Prancha com joelhos apoiados', 'Abdômen', 'tempo', 20, 30],
  ]),
  ...monta('academia', 'C', [
    ['Elevação pélvica', 'Glúteos', 'carga', 10, 12], ['Leg press, pés altos', 'Glúteos', 'carga', 12, 12],
    ['Cadeira abdutora', 'Glúteos', 'carga', 15, 15], ['Glúteo na polia', 'Glúteos', 'carga', 12, 12, 'lado'],
    ['Agachamento no banco com halter', 'Quadríceps', 'carga', 10, 12],
  ]),
  ...monta('casa', 'A', [
    ['Flexão na parede', 'Peito', 'corporal', 10, 15, undefined, 'Mãos na parede na altura do peito, pés um passo atrás. Dobre os cotovelos até chegar perto da parede e empurre.'],
    ['Remada com mochila', 'Costas', 'carga', 12, 12, undefined, 'Joelhos um pouco dobrados, tronco inclinado, costas retas. Segure a mochila e puxe até a barriga.'],
    ['Empurrar garrafas para cima', 'Ombros', 'carga', 12, 15, 'halteres', 'Sentada na cadeira, garrafas na altura dos ombros. Estique os braços para cima e desça devagar.'],
    ['Rosca com garrafas', 'Bíceps', 'carga', 12, 15, 'halteres', 'Em pé, cotovelos junto ao corpo. Dobre os braços levando as garrafas até os ombros.'],
    ['Tríceps com garrafa', 'Tríceps', 'carga', 12, 12, undefined, 'Sentada, segure uma garrafa com as duas mãos acima da cabeça. Dobre os cotovelos para trás e estique.'],
    ['Prancha na parede', 'Abdômen', 'tempo', 20, 30, undefined, 'Antebraços na parede, pés afastados dela, corpo reto. Contraia a barriga e segure.'],
  ]),
  ...monta('casa', 'B', [
    ['Stiff com mochila', 'Posterior de coxa', 'carga', 12, 15, undefined, 'Em pé, mochila nas mãos. Leve o quadril para trás, costas retas, até sentir a parte de trás da coxa. Volte.'],
    ['Ponte com pés afastados', 'Posterior de coxa', 'corporal', 12, 15, undefined, 'Deitada de costas, calcanhares um pouco longe do quadril. Suba o quadril e desça devagar.'],
    ['Dobrar o joelho em pé', 'Posterior de coxa', 'corporal', 15, 15, 'lado', 'Apoiada na cadeira, leve o calcanhar em direção ao bumbum e desça devagar.'],
    ['Panturrilha em pé', 'Panturrilhas', 'corporal', 15, 20, undefined, 'Apoiada na parede, fique na ponta dos pés e desça devagar.'],
    ['Prancha com joelhos', 'Abdômen', 'tempo', 20, 30, undefined, 'Antebraços e joelhos no chão, corpo reto dos ombros aos joelhos. Segure.'],
  ]),
  ...monta('casa', 'C', [
    ['Sentar e levantar', 'Quadríceps', 'carga', 12, 15, undefined, 'Sente na cadeira e levante sem usar as mãos, abraçando a mochila.'],
    ['Elevação pélvica', 'Glúteos', 'carga', 12, 15, undefined, 'Deitada de costas, joelhos dobrados, mochila no quadril. Suba o quadril, aperte o bumbum e desça.'],
    ['Perna para o lado', 'Glúteos', 'corporal', 15, 15, 'lado', 'Deitada de lado, perna de cima esticada. Suba e desça devagar.'],
    ['Perna para trás', 'Glúteos', 'corporal', 15, 15, 'lado', 'Em pé, apoiada na cadeira. Leve a perna esticada para trás sem arquear a lombar.'],
    ['Passo para o lado', 'Glúteos', 'corporal', 10, 10, 'lado', 'Joelhos um pouco dobrados, dê passos laterais devagar, ida e volta.'],
  ]),
]

/** Refeições do plano: [id do alimento, gramas, medida] */
export const PLANO_ALIMENTAR: Record<Exclude<Refeicao, 'extra'>, [string, number, string][]> = {
  cafe: [['taco:488', 100, '2 unidades'], ['taco:52', 50, '2 fatias'], ['taco:461', 30, '1 fatia'], ['taco:182', 80, '1 unidade']],
  almoco: [['taco:3', 120, ''], ['taco:561', 100, ''], ['taco:410', 120, ''], ['app:salada', 150, ''], ['taco:260', 8, '1 colher de sobremesa']],
  lanche: [['taco:449', 170, '1 pote'], ['app:whey', 20, ''], ['taco:7', 30, ''], ['taco:222', 130, '1 unidade'], ['taco:588', 15, '1 punhado pequeno']],
  jantar: [['taco:88', 200, ''], ['taco:377', 100, ''], ['app:salada', 150, ''], ['taco:260', 8, '1 colher de sobremesa']],
}
/** Trocas do plano alimentar, por refeição. */
export const TROCAS_PLANO = [
  { de: 'Frango 120 g', para: 'Tilápia 150 g ou patinho 100 g' },
  { de: 'Arroz 120 g', para: 'Macarrão cozido 110 g ou batata-doce 180 g' },
  { de: 'Batata-doce 200 g', para: 'Arroz 130 g ou mandioca cozida 110 g' },
  { de: 'Whey 20 g', para: 'Frango desfiado 50 g, em um sanduíche por exemplo' },
]
