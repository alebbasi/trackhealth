# TrackHealth

Web app para treinos (academia e casa), cardio, água, alimentação e a meta de 180 dias em 2027.

## Rodar no computador

Instale o [Node.js 22 ou mais novo](https://nodejs.org). Na pasta do projeto:

```bash
npm install
```

```bash
npm run dev
```

Abra http://localhost:5173 e crie sua senha. Os dados ficam em `dados/trackhealth.db`.

Em **Ajustes**, informe idade, altura e peso: as calorias gastas dependem deles. Se preferir, antes da primeira abertura copie `.env.example` para `.env` e preencha `PERFIL_INICIAL`. O `.env` não vai para o GitHub.

Para usar a versão final (mais rápida, instalável): `npm run build`, depois `npm start`, em http://localhost:3333.

## Usar no celular

O celular precisa de um endereço na internet com HTTPS.

1. Crie um banco no [Turso](https://turso.tech). Copie a URL (`libsql://...`) e gere um token.
2. Tenha este projeto no GitHub. Senhas, tokens e dados pessoais nunca vão para o repositório.
3. No [Render](https://render.com), escolha **New > Blueprint** e selecione o repositório. O arquivo `render.yaml` já traz a configuração.
4. Preencha `APP_PASSWORD` (senha longa, só sua), `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` e `PERFIL_INICIAL` (idade,altura,peso).
5. Abra o endereço no celular e use **Adicionar à tela de início**.

O banco fica no Turso porque o disco do plano gratuito do Render é apagado a cada reinício. Confira os limites atuais dos planos gratuitos nos dois sites. Para levar dados do computador: **Ajustes > Baixar backup** e, no endereço novo, **Restaurar backup**.

## Versão que roda no Claude

`npm run build:claude` gera em `dist-claude/` uma página que executa a API de `server/` no próprio navegador e guarda os registros no espaço privado da conta do Claude. O código dela fica em `web/`. Não busca produtos de marca.

## Como os números são calculados

| Número | Regra |
|---|---|
| Volume | séries × repetições × kg, no músculo principal. "Por lado" conta os dois lados; com um peso em cada mão, digita-se o de um. Só conta exercício marcado como feito |
| Peso do corpo e pranchas | aparecem em repetições e segundos, sem virar kg |
| Meta de volume | 2 semanas de referência, depois média das últimas 4 semanas com treino + 5% (ou valor fixo em Ajustes) |
| Séries sugeridas | 2 nas duas primeiras semanas, depois as da ficha ABCD (3 ou 4), editáveis por exercício |
| Séries por músculo | 1 no músculo principal, meia em cada secundário. O previsto vem dos treinos da academia |
| Calorias gastas | Mifflin-St Jeor (fórmula feminina) × rotina + treino (3,5 MET por 40 min, proporcional aos exercícios feitos) + cardio (MET − 1). Estimativa |
| Média consumida | só dias com comida registrada |
| Dias treinados | academia, casa ou cardio; no máximo 1 por dia |
| Excesso | mais de 5% acima da meta (15% para proteína) |

## Alimentos

1.883 itens por 100 g em `server/data/alimentos.json`: TACO 4ª edição (NEPA/UNICAMP), IBGE/POF 2008-2009 com medidas caseiras e alguns complementos com valores típicos (whey, tilápia, cottage). Produtos de marca vêm do [Open Food Facts](https://world.openfoodfacts.org) (licença ODbL) quando você toca em "Buscar produtos de marca". `scripts/montar_alimentos.py` refaz a base.

## API

| Rota | Uso |
|---|---|
| `GET /api/alimentos?q=` | busca com tolerância a erros, acentos e sinônimos |
| `GET /api/alimentos/marcas?q=` | Open Food Facts por nome ou código de barras, com cache de 30 dias |
| `GET /api/alimentos/recentes?refeicao=` | mais usados |
| `POST` / `DELETE /api/alimentos` | cadastro próprio |
| `/api/consumo`, `/api/agua`, `/api/cardio` | registros do dia |
| `/api/treinos`, `/api/exercicios` | cronograma, séries e exercícios |
| `GET /api/resumo?semana=&hoje=` | tudo do Início |
| `/api/ajustes`, `/api/backup` | metas, perfil e cópia dos dados |

## Código

`shared/` tem o plano, os cálculos e as dicas (usados pela API e pelas telas), `server/` a API, `src/` a interface, `tests/` os testes.

```bash
npm test
```

Esqueceu a senha local? `npm run nova-senha -- "nova senha"`. Na nuvem, troque `APP_PASSWORD`.

O TrackHealth não substitui acompanhamento médico ou nutricional.
