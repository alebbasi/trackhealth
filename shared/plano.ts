import type { Exercicio, Local, Metas, Refeicao, Treino, TipoExercicio } from './tipos.ts'

export const MUSCULOS = ['Costas', 'Peito', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Posterior de coxa', 'Lombar', 'Panturrilhas', 'Glúteos', 'Quadríceps', 'Adutores', 'Abdutores', 'Corpo todo']
export const TREINOS: Record<Treino, string> = {
  A: 'Costas e bíceps', B: 'Quadríceps', C: 'Peito, ombros e tríceps', D: 'Posteriores e glúteos',
}
export const LETRAS = Object.keys(TREINOS) as Treino[]
export const REFEICOES: { id: Refeicao; nome: string; kcal: number }[] = [
  { id: 'cafe', nome: 'Café da manhã', kcal: 440 }, { id: 'almoco', nome: 'Almoço', kcal: 530 },
  { id: 'lanche', nome: 'Lanche', kcal: 440 }, { id: 'jantar', nome: 'Jantar', kcal: 480 },
  { id: 'extra', nome: 'Outros', kcal: 0 },
]
export const METAS_PLANO: Metas = {
  kcal: 1890, p: 144, c: 202, g: 57, f: 30, aguaMl: 3500, diasAno: 180, pesoKg: 70, baseKcal: 1846, volumeKg: null, cardioMin: 80,
}
/** Valores de exemplo. Os reais vêm de PERFIL_INICIAL ou da tela Ajustes e ficam só no banco. */
export const PERFIL_PLANO = { nome: '', idade: 30, alturaCm: 165, pesoKg: 70, fator: 1.3 }
export const DIAS_PADRAO: Record<Treino, number> = { A: 0, B: 1, C: 3, D: 4 }

/** Ficha ABCD. As séries valem a partir da semana 3; nas duas primeiras são 2. */
type L = [id: string, nome: string, musculo: string, tipo: TipoExercicio, series: number, repsMin: number, repsMax: number, extra?: 'lado' | 'halteres' | '', comoFazer?: string]
const monta = (local: Local, treino: Treino, linhas: L[]): Exercicio[] =>
  linhas.map(([id, nome, musculo, tipo, series, repsMin, repsMax, extra, comoFazer = ''], i) => ({
    id, local, treino, nome, musculo, tipo, series, repsMin, repsMax,
    porLado: extra === 'lado', halteres: extra === 'halteres', comoFazer, ordem: i,
  }))

// Quem já estava na ficha ABC mantém o id antigo (mesmo que a letra tenha mudado), para o app lembrar a última carga.
export const EXERCICIOS: Exercicio[] = [
  ...monta('academia', 'A', [
    ['academia-A-1', 'Puxada frontal', 'Costas', 'carga', 4, 10, 12], ['academia-A-3', 'Remada baixa', 'Costas', 'carga', 4, 10, 12],
    ['abcd-remada-unilateral', 'Remada unilateral com halter', 'Costas', 'carga', 3, 10, 12, 'lado'],
    ['academia-A-5', 'Rosca direta', 'Bíceps', 'carga', 3, 12, 12], ['abcd-rosca-martelo', 'Rosca martelo', 'Bíceps', 'carga', 3, 12, 12, 'halteres'],
  ]),
  ...monta('academia', 'B', [
    ['abcd-agachamento-smith', 'Agachamento no Smith', 'Quadríceps', 'carga', 4, 10, 12], ['abcd-leg-press', 'Leg press 45°', 'Quadríceps', 'carga', 4, 10, 12],
    ['abcd-cadeira-extensora', 'Cadeira extensora', 'Quadríceps', 'carga', 3, 12, 12], ['academia-C-3', 'Cadeira abdutora', 'Abdutores', 'carga', 3, 15, 15],
    ['academia-B-5', 'Panturrilha em pé', 'Panturrilhas', 'carga', 3, 15, 15],
  ]),
  ...monta('academia', 'C', [
    ['academia-A-2', 'Supino na máquina', 'Peito', 'carga', 4, 10, 12], ['abcd-peck-deck', 'Peck deck (voador)', 'Peito', 'carga', 3, 12, 12],
    ['academia-A-4', 'Desenvolvimento com halteres', 'Ombros', 'carga', 3, 10, 12, 'halteres'], ['abcd-elevacao-lateral', 'Elevação lateral', 'Ombros', 'carga', 4, 12, 12, 'halteres'],
    ['academia-A-6', 'Tríceps na polia', 'Tríceps', 'carga', 3, 12, 12], ['abcd-triceps-frances', 'Tríceps francês com halter', 'Tríceps', 'carga', 3, 12, 12],
  ]),
  ...monta('academia', 'D', [
    ['academia-B-2', 'Stiff com halteres', 'Posterior de coxa', 'carga', 4, 10, 12, 'halteres'], ['academia-B-3', 'Cadeira flexora', 'Posterior de coxa', 'carga', 4, 10, 12],
    ['academia-C-1', 'Elevação pélvica', 'Glúteos', 'carga', 4, 10, 12], ['abcd-sumo-halter', 'Agachamento sumô com halter', 'Glúteos', 'carga', 3, 10, 12],
    ['abcd-panturrilha-d', 'Panturrilha em pé', 'Panturrilhas', 'carga', 3, 15, 15],
  ]),
  ...monta('casa', 'A', [
    ['casa-A-2', 'Remada com mochila', 'Costas', 'carga', 3, 12, 15, '', 'Tronco inclinado, costas retas, joelhos um pouco dobrados. Puxe a mochila até a barriga.'],
    ['abcd-casa-remada-braco', 'Remada com um braço', 'Costas', 'carga', 3, 12, 12, 'lado', 'Uma mão apoiada na cadeira, a outra puxa a mochila até a cintura.'],
    ['casa-A-4', 'Rosca com garrafas', 'Bíceps', 'carga', 3, 12, 15, 'halteres', 'Cotovelos junto ao corpo, palmas para cima. Leve as garrafas até os ombros.'],
    ['abcd-casa-rosca-martelo', 'Rosca martelo', 'Bíceps', 'carga', 3, 12, 15, 'halteres', 'Igual à rosca, mas com as palmas viradas uma para a outra.'],
  ]),
  ...monta('casa', 'B', [
    ['abcd-casa-agachamento', 'Agachamento com mochila', 'Quadríceps', 'carga', 3, 12, 15, '', 'Mochila no peito. Bumbum para trás, desça até onde for confortável e suba.'],
    ['casa-C-1', 'Sentar e levantar', 'Quadríceps', 'corporal', 3, 12, 15, '', 'Sente na cadeira e levante sem usar as mãos.'],
    ['casa-C-2', 'Elevação pélvica', 'Glúteos', 'carga', 3, 12, 15, '', 'Deitada, joelhos dobrados, mochila no quadril. Suba e aperte o bumbum.'],
    ['casa-C-3', 'Perna para o lado', 'Abdutores', 'corporal', 3, 15, 15, 'lado', 'Deitada de lado, suba a perna esticada e desça devagar.'],
  ]),
  ...monta('casa', 'C', [
    ['casa-A-1', 'Flexão na parede', 'Peito', 'corporal', 3, 10, 15, '', 'Mãos na parede, pés um passo atrás. Dobre os cotovelos e empurre.'],
    ['casa-A-3', 'Empurrar garrafas para cima', 'Ombros', 'carga', 3, 12, 15, 'halteres', 'Sentada, garrafas nos ombros. Estique os braços para cima e desça.'],
    ['abcd-casa-elevacao-lateral', 'Elevar os braços de lado', 'Ombros', 'carga', 3, 12, 12, 'halteres', 'Em pé, suba as garrafas pelos lados até a altura dos ombros.'],
    ['casa-A-5', 'Tríceps com garrafa', 'Tríceps', 'carga', 3, 12, 12, '', 'Segure uma garrafa com as duas mãos acima da cabeça. Dobre os cotovelos e estique.'],
  ]),
  ...monta('casa', 'D', [
    ['abcd-casa-sumo', 'Agachamento sumô', 'Glúteos', 'carga', 3, 12, 15, '', 'Pés bem afastados, pontas para fora, mochila nas mãos. Desça e suba.'],
    ['casa-B-1', 'Stiff com mochila', 'Posterior de coxa', 'carga', 3, 12, 15, '', 'Leve o quadril para trás, costas retas, até sentir a parte de trás da coxa. Volte.'],
    ['casa-B-2', 'Ponte com pés afastados', 'Posterior de coxa', 'corporal', 3, 12, 15, '', 'Deitada, calcanhares um pouco longe do quadril. Suba o quadril e desça.'],
    ['casa-B-4', 'Panturrilha em pé', 'Panturrilhas', 'corporal', 3, 15, 20, '', 'Apoiada na parede, suba na ponta dos pés e desça devagar.'],
  ]),
]
/** Exercícios da ficha ABC que saíram na ABCD. */
export const EXERCICIOS_ABC_FORA = ['academia-A-7', 'academia-B-1', 'academia-B-4', 'academia-B-6', 'academia-C-2', 'academia-C-4', 'academia-C-5', 'casa-A-6', 'casa-B-3', 'casa-B-5', 'casa-C-4', 'casa-C-5']
/** Músculos trabalhados de forma secundária: cada série conta como meia. */
export const SECUNDARIOS: Record<string, string[]> = {
  'academia-A-1': ['Bíceps'], 'academia-A-3': ['Bíceps'], 'abcd-remada-unilateral': ['Bíceps'],
  'abcd-agachamento-smith': ['Glúteos'], 'abcd-leg-press': ['Glúteos'],
  'academia-A-2': ['Ombros', 'Tríceps'], 'academia-A-4': ['Tríceps'],
  'academia-B-2': ['Glúteos'], 'abcd-sumo-halter': ['Quadríceps'],
  'casa-A-2': ['Bíceps'], 'abcd-casa-remada-braco': ['Bíceps'], 'abcd-casa-agachamento': ['Glúteos'], 'casa-C-1': ['Glúteos'],
  'casa-A-1': ['Ombros', 'Tríceps'], 'casa-A-3': ['Tríceps'], 'abcd-casa-sumo': ['Quadríceps'], 'casa-B-1': ['Glúteos'], 'casa-B-2': ['Glúteos'],
}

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
