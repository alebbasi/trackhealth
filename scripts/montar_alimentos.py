#!/usr/bin/env python3
"""Gera server/data/alimentos.json a partir das tabelas públicas.

Uso: python3 scripts/montar_alimentos.py TACO.json ibge.sql pof_medidas_caseiras.csv
Fontes:
  TACO 4a ed. (NEPA/UNICAMP)  github.com/marcelosanto/tabela_taco  (TACO.json)
  IBGE/POF 2008-2009          github.com/renandspedrosa/tabela-taco-api (database/seeders/scripts/ibge.sql)
  Medidas caseiras IBGE/POF   github.com/brolesi/taco (data/processed/pof/pof_medidas_caseiras.csv)
Valores por 100 g da parte comestível.
"""
import ast, collections, csv, json, re, sys

def num(v):
    if isinstance(v, (int, float)): return float(v)
    try: return float(str(v).replace('.', '').replace(',', '.'))
    except ValueError: return 0.0

r1 = lambda x: round(x + 1e-9, 1)
out = []

# ---------- curadoria: nomes amigáveis, porções e prioridade na busca ----------
# id TACO: (nome ou None, prioridade 1-3, [(porção, g), ...])
C = {
 1:("Arroz integral cozido",3,[("Colher de servir",45),("Escumadeira",85),("Xícara",160)]),
 3:("Arroz branco cozido",3,[("Colher de servir",45),("Escumadeira",85),("Xícara",160)]),
 7:("Aveia em flocos",3,[("Colher de sopa",15),("Porção",30)]),
 21:(None,1,[("Xícara",30)]),
 39:("Macarrão instantâneo (pacote seco)",2,[("Pacote",80)]),
 48:("Pão de forma com aveia",2,[("Fatia",25)]),
 52:("Pão de forma integral",3,[("Fatia",25),("2 fatias",50)]),
 53:("Pão francês",3,[("Unidade",50),("Meia unidade",25)]),
 56:("Pastel de carne frito",2,[("Unidade",90)]), 58:("Pastel de queijo frito",2,[("Unidade",90)]),
 61:("Pipoca com óleo, sem sal",2,[("Xícara",10),("Saco médio",50)]),
 63:("Torrada de pão francês",2,[("Unidade",8)]),
 64:("Abóbora cabotiá cozida",2,[("Colher de sopa",36),("Pedaço",60)]),
 70:("Abobrinha cozida",3,[("Colher de sopa",30)]),72:("Abobrinha refogada",2,[("Colher de sopa",30)]),
 78:("Alface crespa",3,[("Folha",10),("Prato de sobremesa",40)]),77:("Alface americana",2,[("Folha",15)]),
 86:("Mandioquinha (batata-baroa) cozida",2,[("Colher de sopa",35)]),
 88:("Batata-doce cozida",3,[("Rodela",30),("Unidade média",150)]),
 90:("Batata chips",2,[("Pacote pequeno",45),("Punhado",20)]),
 91:("Batata-inglesa cozida",3,[("Unidade média",140),("Colher de sopa",30)]),
 93:("Batata frita",3,[("Porção pequena",80),("Porção média",120)]),
 95:("Berinjela cozida",2,[("Colher de sopa",30)]),97:("Beterraba cozida",2,[("Colher de sopa",20)]),
 98:("Beterraba crua",2,[("Colher de sopa ralada",16)]),
 100:("Brócolis cozido",3,[("Colher de sopa",15),("Ramo",30),("Xícara",90)]),
 109:("Cenoura cozida",3,[("Colher de sopa",25)]),110:("Cenoura crua",2,[("Colher de sopa ralada",12),("Unidade média",80)]),
 112:("Chuchu cozido",2,[("Colher de sopa",30)]),
 116:("Couve refogada",2,[("Colher de sopa",20)]),118:("Couve-flor cozida",2,[("Ramo",30),("Colher de sopa",25)]),
 129:("Mandioca cozida",3,[("Pedaço",50),("Colher de sopa",30)]),131:("Farofa de mandioca temperada",2,[("Colher de sopa",15)]),
 140:("Pão de queijo",3,[("Unidade pequena",20),("Unidade média",50)]),
 142:("Pepino cru",2,[("Rodela",5),("Unidade média",100)]),
 157:("Tomate cru",3,[("Rodela",15),("Unidade média",90)]),159:("Molho de tomate",2,[("Colher de sopa",20)]),
 152:("Rúcula",2,[("Folha",5),("Prato de sobremesa",30)]),
 162:(None,1,[("Colher de sopa",20)]),
 163:("Abacate",3,[("Colher de sopa",45),("Meia unidade",200)]),164:("Abacaxi",2,[("Fatia",75)]),
 167:("Açaí com xarope de guaraná",2,[("Tigela",250),("Copo",180)]),
 179:("Banana-nanica",3,[("Unidade média",86)]),182:("Banana-prata",3,[("Unidade média",80)]),
 197:(None,1,[("Unidade média",170)]),200:("Goiaba vermelha",2,[("Unidade média",170)]),
 207:("Kiwi",2,[("Unidade média",76)]),214:("Laranja-pera",3,[("Unidade média",137)]),
 215:("Suco de laranja natural",3,[("Copo americano",165),("Copo grande",240)]),
 222:("Maçã fuji com casca",3,[("Unidade média",130)]),221:("Maçã argentina com casca",2,[("Unidade média",130)]),
 225:("Mamão formosa",2,[("Fatia",170)]),226:("Mamão papaia",3,[("Meia unidade",155)]),
 229:("Manga palmer",2,[("Unidade média",200),("Fatia",60)]),235:("Melancia",3,[("Fatia",200)]),236:("Melão",2,[("Fatia",90)]),
 239:("Morango",3,[("Unidade",12),("Xícara",150)]),242:("Pera",2,[("Unidade média",130)]),
 251:("Tangerina poncã",2,[("Unidade média",135)]),256:("Uva itália",2,[("Cacho pequeno",170),("10 unidades",80)]),
 260:("Azeite de oliva extravirgem",3,[("Colher de chá",3),("Colher de sobremesa",8),("Colher de sopa",13)]),
 261:("Manteiga com sal",3,[("Ponta de faca",5),("Colher de chá",8)]),
 265:("Margarina com sal",2,[("Ponta de faca",5),("Colher de chá",8)]),
 272:("Óleo de soja",2,[("Colher de sopa",13)]),
 277:("Atum em óleo (conserva)",2,[("Lata drenada",120),("Colher de sopa",16)]),
 317:("Salmão grelhado sem pele",3,[("Filé",120)]),315:("Salmão grelhado com pele",2,[("Filé",120)]),
 319:("Sardinha em óleo (conserva)",2,[("Lata drenada",85),("Unidade",33)]),
 301:("Merluza assada",2,[("Filé",120)]),
 326:("Carne moída (acém) cozida",3,[("Colher de sopa",25),("Colher de servir",50)]),
 340:("Bife à milanesa (contrafilé)",2,[("Bife",130)]),
 344:("Contrafilé grelhado com gordura",2,[("Bife",100)]),346:("Contrafilé grelhado sem gordura",3,[("Bife",100)]),
 347:("Costela bovina assada",2,[("Pedaço",80)]),
 370:("Alcatra grelhada sem gordura",3,[("Bife",100)]),
 377:("Patinho grelhado ou moído, sem gordura",3,[("Colher de sopa",25),("Bife",100)]),
 381:("Picanha grelhada com gordura",3,[("Fatia",100)]),383:("Picanha grelhada sem gordura",2,[("Fatia",100)]),
 386:("Coxinha de frango",3,[("Unidade pequena",25),("Unidade média",110)]),
 401:("Filé de frango à milanesa",2,[("Filé",140)]),
 408:("Peito de frango cozido, sem pele",3,[("Colher de sopa desfiado",20),("Filé",100)]),
 410:("Peito de frango grelhado, sem pele",3.4,[("Filé",100),("Filé grande",140)]),
 411:("Sobrecoxa de frango assada com pele",2,[("Unidade",65)]),413:("Sobrecoxa de frango assada sem pele",2,[("Unidade",55)]),
 417:("Hambúrguer bovino grelhado",3,[("Unidade",80)]),416:("Hambúrguer bovino frito",2,[("Unidade",80)]),
 420:("Linguiça de frango grelhada",2,[("Gomo",60)]),423:("Linguiça de porco grelhada",2,[("Gomo",60)]),422:("Linguiça de porco frita",2,[("Gomo",60)]),
 424:("Mortadela",2,[("Fatia",15)]),439:("Presunto sem capa de gordura",3,[("Fatia",15)]),438:("Presunto com capa de gordura",1,[("Fatia",15)]),
 432:("Lombo de porco assado",2,[("Fatia",80)]),443:("Salame",2,[("Fatia",6)]),
 425:("Peito de peru assado",1,[("Fatia",15)]),
 447:("Creme de leite",3,[("Colher de sopa",15),("Caixinha",200)]),
 448:("Iogurte natural integral",3,[("Pote",170),("Copo",200)]),449:("Iogurte natural desnatado",3,[("Pote",170),("Copo",200)]),
 451:("Iogurte sabor morango",2,[("Pote",90),("Copo",170)]),
 453:("Leite condensado",3,[("Colher de sopa",20)]),455:("Leite achocolatado",2,[("Caixinha",200)]),
 460:("Leite fermentado",2,[("Frasco",80)]),
 461:("Queijo minas frescal",3,[("Fatia",30)]),463:("Queijo muçarela",5,[("Fatia",20)]),464:("Queijo parmesão",2,[("Colher de sopa ralado",15)]),
 465:("Queijo pasteurizado (processado)",1,[("Colher de sopa",25)]),
 467:("Queijo prato",3,[("Fatia",20)]),469:("Ricota",3,[("Fatia",30),("Colher de sopa",25)]),
 471:("Café sem açúcar",3,[("Xícara de café",50),("Xícara de chá",200)]),
 474:("Cerveja pilsen",3,[("Lata",350),("Long neck",330),("Copo",300)]),
 478:("Água de coco",2,[("Copo",200)]),480:("Refrigerante de cola",3,[("Copo",200),("Lata",350)]),481:("Refrigerante de guaraná",3,[("Copo",200),("Lata",350)]),
 484:("Omelete de queijo",2,[("Unidade",120)]),
 486:("Clara de ovo cozida",2,[("Unidade",34)]),488:("Ovo de galinha cozido",3.5,[("Unidade",50),("2 unidades",100)]),490:("Ovo de galinha frito",3,[("Unidade",50)]),
 491:("Achocolatado em pó",2,[("Colher de sopa",16)]),492:("Açúcar cristal",1,[("Colher de chá",5),("Colher de sopa",15)]),
 494:("Açúcar refinado",3,[("Colher de chá",5),("Colher de sopa",15)]),
 495:("Chocolate ao leite",3,[("Quadradinho",5),("Barra pequena",25),("Bombom",20)]),498:("Chocolate meio amargo",3,[("Quadradinho",5),("Barra pequena",25)]),
 501:("Doce de leite",3,[("Colher de sopa",20)]),507:("Mel",2,[("Colher de chá",9),("Colher de sopa",20)]),
 524:("Maionese",3,[("Colher de chá",8),("Colher de sopa",20)]),
 537:("Estrogonofe de carne",2,[("Colher de servir",60),("Concha",120)]),538:("Estrogonofe de frango",3,[("Colher de servir",60),("Concha",120)]),
 540:("Feijoada",2,[("Concha",150)]),542:("Macarrão à bolonhesa",3,[("Pegador",110),("Prato raso",250)]),
 551:("Tapioca com manteiga",3,[("Unidade",100)]),533:("Cuscuz de milho cozido",3,[("Fatia",85)]),
 558:("Amendoim torrado salgado",3,[("Punhado",30),("Colher de sopa",15)]),579:("Paçoca",2,[("Unidade",20)]),
 561:("Feijão-carioca cozido",3.4,[("Concha pequena",60),("Concha média",86),("Concha cheia",140)]),
 567:("Feijão-preto cozido",3,[("Concha pequena",60),("Concha média",86),("Concha cheia",140)]),
 577:("Lentilha cozida",2,[("Colher de sopa",20),("Concha",86)]),584:("Tofu",2,[("Fatia",30)]),
 587:("Amêndoa torrada",2,[("Unidade",1),("Punhado",20)]),588:("Castanha-de-caju torrada",3,[("Unidade",2.5),("Punhado pequeno",15)]),
 589:("Castanha-do-pará",3,[("Unidade",4)]),593:("Gergelim",1,[("Colher de sopa",10)]),594:("Linhaça",2,[("Colher de sopa",10)]),
 597:("Nozes",2,[("Unidade",5)]),
}
taco = json.load(open(sys.argv[1], encoding='utf8'))
for r in taco:
    if not isinstance(r['energy_kcal'], (int, float)): continue
    nome = re.sub(r'\s+', ' ', r['description']).strip().replace('üi', 'ui').replace('Quiche', 'Quiche').replace('mingnon', 'mignon')
    nome = re.sub(r',(\S)', r', \1', nome).replace('/10minutos', '').replace('mozarela', 'muçarela')
    nome = re.sub(r'(suco|cerveja|aguardente|pilsen) \d$', r'\1', nome)
    c = C.get(r['id'])
    out.append(dict(id=f"taco:{r['id']}", nome=(c and c[0]) or nome, fonte='TACO', categoria=r['category'], prio=c[1] if c else 0,
        kcal=r1(num(r['energy_kcal'])), p=r1(num(r['protein_g'])), c=r1(max(0, num(r['carbohydrate_g']))), g=r1(num(r['lipid_g'])), f=r1(num(r['fiber_g'])),
        porcoes=[list(x) for x in c[2]] if c else []))

# ---------- complementos (valores típicos de rótulo; edite pelo cadastro se o seu for diferente) ----------
T = {r['id']: r for r in taco}
def media(ids):
    d = {}
    for k, s in (('kcal','energy_kcal'),('p','protein_g'),('c','carbohydrate_g'),('g','lipid_g'),('f','fiber_g')):
        d[k] = r1(sum(num(T[i][s]) for i in ids) / len(ids))
    return d
out.append(dict(id='app:salada', nome='Legumes e salada (mistura)', fonte='TrackHealth', categoria='Verduras, hortaliças e derivados', prio=3,
    **media([78, 157, 109, 100, 70]), porcoes=[['Porção do plano',150],['Colher de sopa',25],['Prato de sobremesa',80]]))
for id, nome, cat, pr, k, p, c, g, f, por in [
 ('whey','Whey protein concentrado (pó)','Suplementos',3,400,78,8,6,0,[['Porção do plano',20],['Dose (scoop)',30]]),
 ('whey-iso','Whey protein isolado (pó)','Suplementos',2,370,88,2,1,0,[['Dose (scoop)',30]]),
 ('creatina','Creatina (pó)','Suplementos',2,0,0,0,0,0,[['Dose',3]]),
 ('tilapia','Tilápia grelhada','Pescados e frutos do mar',3,128,26.2,0,2.7,0,[['Filé',120],['Porção do plano',150]]),
 ('cottage','Queijo cottage','Leite e derivados',3,98,11.1,3.4,4.3,0,[['Colher de sopa',30]]),
 ('atum-agua','Atum em água (conserva, drenado)','Pescados e frutos do mar',3,116,25.5,0,0.8,0,[['Lata drenada',120],['Colher de sopa',16]]),
 ('pasta-amendoim','Pasta de amendoim integral','Nozes e sementes',3,588,25,20,50,6,[['Colher de chá',8],['Colher de sopa',15]]),
 ('iogurte-grego-zero','Iogurte grego natural zero gordura','Leite e derivados',3,59,10.2,3.6,0.4,0,[['Pote',100],['Porção',170]]),
 ('tapioca','Goma de tapioca hidratada','Cereais e derivados',3,240,0,60,0,0,[['Colher de sopa',20],['Unidade média',60]]),
 ('chia','Semente de chia','Nozes e sementes',2,486,16.5,42.1,30.7,34.4,[['Colher de sopa',12]]),
 ('quinoa','Quinoa cozida','Cereais e derivados',2,120,4.4,21.3,1.9,2.8,[['Colher de servir',45]]),
 ('grao','Grão-de-bico cozido','Leguminosas e derivados',3,164,8.9,27.4,2.6,7.6,[['Colher de sopa',25],['Concha',100]]),
 ('mirtilo','Mirtilo (blueberry)','Frutas e derivados',1,57,0.7,14.5,0.3,2.4,[['Xícara',148]]),
 ('refri-zero','Refrigerante zero açúcar','Bebidas',3,0,0,0,0,0,[['Copo',200],['Lata',350]]),
 ('brownie','Brownie de chocolate','Produtos açucarados',1,466,6.2,50,29,2,[['Unidade',50]]),
]:
    out.append(dict(id='app:'+id, nome=nome, fonte='TrackHealth', categoria=cat, prio=pr, kcal=k, p=p, c=c, g=g, f=f, porcoes=por))

# ---------- IBGE ----------
M = {'COLHER DE SOPA':'Colher de sopa','COLHER DE ARROZ/SERVIR':'Colher de servir','UNIDADE':'Unidade','UNIDADE PEQUENA':'Unidade pequena','FATIA':'Fatia','PORCAO':'Porção',
 'PEDACO':'Pedaço','CONCHA':'Concha','BIFE':'Bife','FILE':'Filé','COPO AMERICANO':'Copo americano','COPO MEDIO':'Copo médio','ESCUMADEIRA':'Escumadeira','PEGADOR':'Pegador',
 'XICARA DE CHA':'Xícara de chá','LATA (350 ML)':'Lata (350 ml)','POTE':'Pote','PACOTE':'Pacote','TACA':'Taça','DOSE':'Dose','COLHER DE CHA':'Colher de chá','PRATO RASO':'Prato raso',
 'RODELA':'Rodela','PUNHADO':'Punhado','FOLHA':'Folha','BARRA':'Barra','BOLA':'Bola','COXA':'Coxa','SOBRECOXA':'Sobrecoxa','ASA':'Asa','POSTA':'Posta','GOMO':'Gomo','ESPETINHO':'Espetinho','TIGELA':'Tigela'}
ordem = list(M)
med = collections.defaultdict(dict)
for r in csv.DictReader(open(sys.argv[3], encoding='utf8')):
    n = r['descricao_medida']
    if n in M and r['quantidade_g']:
        med[(int(r['codigo_alimento']), int(r['codigo_preparacao'] or 99))].setdefault(n, float(r['quantidade_g']))
linhas = []
for l in open(sys.argv[2], encoding='utf8'):
    l = l.strip()
    if re.match(r'\(\d{5,}', l): linhas.append(ast.literal_eval(re.sub(r'\bNULL\b', 'None', l.rstrip(',;'))))
PREP = {1:'cru',2:'cozido',3:'grelhado',4:'assado',5:'frito',6:'à milanesa',7:'refogado',8:'com molho vermelho',9:'com molho branco',10:'ao alho e óleo',11:'com manteiga ou óleo',12:'ao vinagrete',13:'ensopado',14:'mingau',15:'em sopa'}
pref = [99, 2, 3, 4, 7, 5, 1, 13, 6, 8, 9, 10, 11, 12, 14, 15]
linhas.sort(key=lambda r: (r[0], pref.index(r[3] or 99)))
vistos, base = {}, {}
nomes = {a['nome'].lower() for a in out}
for r in linhas:
    cod, desc, cat, prep = r[0], re.sub(r'\s+', ' ', r[1]).strip(), r[2], r[3] or 99
    k, p, g, c, f = (r1(num(v)) for v in r[5:10])
    mac = (k, p, c, g)
    raiz = re.sub(r'\s*(,? ?(orgânic[oa]|light|diet))+$', '', desc, flags=re.I).lower()
    if (raiz, mac) in vistos: continue            # variantes com os mesmos valores
    if 'não especificad' in desc.lower(): continue
    vistos[(raiz, mac)] = 1
    fem = desc.split()[0].rstrip('s').endswith('a')
    s = PREP.get(prep, '')
    if fem and s and s[-1] == 'o' and ' ' not in s: s = s[:-1] + 'a'
    nome = desc + (f', {s}' if s else '')
    if desc == 'Macarrão' and prep == 99: nome = 'Macarrão cozido'
    if nome.lower() in nomes: continue
    nomes.add(nome.lower())
    ms = med.get((cod, prep)) or med.get((cod, 99)) or {}
    por = [[M[n], q] for n, q in sorted(ms.items(), key=lambda x: ordem.index(x[0]))][:5]
    out.append(dict(id=f'ibge:{cod}-{prep}', nome=nome, fonte='IBGE', categoria=cat, prio=4 if nome in ('Macarrão cozido','Leite de vaca integral') else 2 if nome in ('Leite de vaca desnatado','Leite de vaca semidesnatado','Requeijão','Granola') else 0,
        kcal=k, p=p, c=c, g=g, f=f, porcoes=por))
json.dump(out, open('server/data/alimentos.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), collections.Counter(a['fonte'] for a in out))
ruins = [(a['nome'], a['kcal'], round(4*a['p']+4*a['c']+9*a['g'])) for a in out if abs(a['kcal']-(4*a['p']+4*a['c']+9*a['g'])) > max(40, .3*a['kcal'])]
print('energia divergente:', len(ruins), ruins[:40])
