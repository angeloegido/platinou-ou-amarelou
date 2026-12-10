# 🐔 Platinou ou Amarelou?

Simulador de cabelo do **campeonato dos primos**: cada um sobe fotos de 9 ângulos, testa platinado (ou rosa, azul, verde…), mexe na sobrancelha, gira a cabeça em 360° com cenário, grava vídeo e manda tudo no grupo do WhatsApp. Tem ranking de coragem e votação.

## O que tem

| Parte | Como funciona | Custo |
|---|---|---|
| Fotos (9 ângulos, grade 5+4) | câmera ou galeria, com dicas por ângulo e aviso de foto escura/borrada | grátis |
| **Prévia rápida** de cabelo | IA **no próprio celular** (MediaPipe, Apache 2.0): recorta o cabelo de cada foto e pinta preservando os fios | grátis, ilimitado, offline |
| Sobrancelha | pontos do rosto (MediaPipe Face Landmarker): platinada, taturana, fina, monocelha, sumida | grátis |
| **Giro 360°** | arrastar gira passando pelas fotos; ↕ mostra topo/queixo; zoom por pinça/roda; troca de fundo com recorte da pessoa (preto, cor, praia, pôr do sol, espaço, balada, montanha, salão ou foto sua) | grátis |
| Vídeo 360° | grava 7 s girando, com nome e cor, em MP4 quando o navegador suporta (senão WebM) | grátis |
| Enviar | certificado oficial, grade 9 fotos, grade "antes", vídeo, link do 360°: no celular abre o WhatsApp com o arquivo anexado; no computador baixa e abre o WhatsApp Web | grátis |
| **Modo Caprichado** | IA de imagem do Gemini com a **chave grátis do próprio usuário** (fica só no aparelho) | grátis dentro da cota diária do Google |
| Ranking | mais corajosos / mais votados, 1 voto por visual, lista "ainda não aceitaram", botão de cutucar no WhatsApp. Online e ao vivo com Supabase; sem Supabase funciona só no aparelho | grátis |
| PWA | instala na tela inicial; a IA fica em cache depois da 1ª vez | |

Privacidade: as fotos ficam no aparelho (IndexedDB). Só saem no Modo Caprichado (vão para o Google) ou quando a pessoa publica no ranking / gera o link do 360° (miniaturas recortadas vão para o Supabase).

## Rodar no computador

```powershell
cd C:\Claude\HairSimulator\app
npm install
npm run dev
```

Abra `http://localhost:5190`. Para testar no celular na mesma rede Wi-Fi, use o endereço "Network" que aparece no terminal. Câmera e compartilhamento no celular exigem **https**, então teste essas partes depois de publicar.

Em modo dev aparece o botão **🧪 Carregar fotos de teste**, que usa as fotos da pasta `fixtures/`. Essas fotos **não** entram no build de produção.

Outros comandos: `npm test` (testes), `npm run build` (gera `dist/`), `npm run preview` (serve o build em `http://localhost:4173`).

O primeiro `npm run dev`/`build` baixa os modelos de IA do Google (~20 MB) para `public/models` (script `scripts/setup-assets.mjs`).

## Publicar de graça na Vercel

1. Crie um repositório no GitHub e suba a pasta `app/` (o `.gitignore` já exclui `node_modules`, `dist`, modelos e `.env`).
2. Em [vercel.com](https://vercel.com) → **Add New → Project** → importe o repositório. A Vercel detecta tudo pelo `vercel.json` (build `npm run build`, saída `dist`).
3. (Opcional, para o ranking online) em **Settings → Environment Variables** adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e faça **Redeploy**.
4. Mande o link no grupo da família. 🎉

> Atenção: a pasta `fixtures/` tem fotos pessoais de teste. Se o repositório for público, apague-a antes de subir ou mantenha o repositório **privado**.

## Ranking online (Supabase, plano grátis)

1. Crie um projeto em [supabase.com](https://supabase.com).
2. **SQL Editor** → cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
3. **Project Settings → API**: copie a *Project URL* e a *anon public key* para as variáveis acima (ou para um arquivo `.env` local, a partir do `.env.example`).

**Testar o ranking online no computador** (precisa do Docker): `npx supabase start` sobe um Supabase local já com o banco (pasta `supabase/migrations`). Depois crie `.env.local` com `VITE_SUPABASE_URL=http://127.0.0.1:54321` e a `ANON_KEY` que aparece em `npx supabase status`. Abra o app em `http://localhost:5190` e em `http://127.0.0.1:5190`: são dois "aparelhos" diferentes, e votos e publicações aparecem ao vivo de um para o outro. Para desligar: `npx supabase stop`.

**Testar no celular sem publicar**: no PowerShell rode `$env:HTTPS=1; $env:PORT=5191; npm run dev` e abra `https://IP-DO-COMPUTADOR:5191` no celular (mesmo Wi-Fi). Aceite o aviso de certificado (Avançado → Continuar).

Todos os primos usam o mesmo **código do campeonato** (padrão `PRIMOS2026`, muda em ⚙️ Ajustes). Sem login: cada aparelho vira um jogador. É uma brincadeira de família, então o acesso é aberto para quem tem o link e o código.

## Modo Caprichado (Gemini)

Cada pessoa pega uma chave grátis em [aistudio.google.com/apikey](https://aistudio.google.com/apikey) e cola no app quando tocar em ✨ Modo Caprichado (ou em ⚙️ Ajustes). O modelo padrão é `gemini-2.5-flash-image`; se o Google lançar outro, troque o nome em ⚙️ Ajustes. Os resultados ficam guardados no aparelho para não gastar cota de novo.

## Estrutura

```
src/
  data.ts            cores, sobrancelhas, ângulos, frases e Coragômetro
  state.ts           estado + salvar no aparelho (IndexedDB)
  ai/vision.ts       MediaPipe: cabelo, pessoa, pontos do rosto
  ai/pixels.ts       pintura do cabelo (funções puras, testadas)
  ai/brows.ts        laboratório de sobrancelha
  ai/render.ts       "depois" de cada foto + recorte sem fundo
  ai/gemini.ts       Modo Caprichado (BYOK)
  spinview.ts        motor do Giro 360° + cenários + gravação de vídeo
  share/media.ts     certificado, grade 5+4, compartilhar no WhatsApp
  backend/ranking.ts ranking local ou Supabase
  screens/*.ts       telas
tests/core.test.ts   testes (npm test)
supabase/schema.sql  banco do ranking
```
