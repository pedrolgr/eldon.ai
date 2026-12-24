<p align="center">
  <img src="docs/capa.png" alt="Eldon, o vigia da sua call no Discord: uma colina escura com dois olhos amarelos e um farol aceso no topo" width="100%">
</p>

<p align="center">
  Bot do Discord que ouve canais de voz, transcreve as conversas em português<br>
  e sinaliza falas impróprias para menores de 18 anos, quase em tempo real.
</p>

<p align="center">
  <a href="#o-que-ele-faz">O que ele faz</a> ·
  <a href="#como-funciona">Como funciona</a> ·
  <a href="#como-rodar">Como rodar</a> ·
  <a href="#ajustes">Ajustes</a> ·
  <a href="#testes">Testes</a>
</p>

## O que ele faz

<img src="docs/registro.png" alt="Uma fala sinalizada no painel, com autor, canal, data, a palavra ofensiva destacada, o motivo e o áudio" width="100%">

No chat de texto, a mensagem fica lá para a moderação ler. Na call, a fala some assim que termina. O Eldon guarda as falas que passaram do limite, com o texto, o motivo e o áudio, para um moderador ouvir e decidir o que fazer. Ele não silencia nem expulsa ninguém.

<img src="docs/posto.png" alt="Escolha do canal de voz no painel, com o botão Salvar canal" width="100%">

Quem é dono ou gerencia o servidor entra no painel com a conta do Discord e escolhe o canal que o bot vai acompanhar. Depois, basta enviar `!start` em qualquer canal de texto do servidor.

## Como funciona

<img src="docs/caminho.png" alt="O caminho de uma frase: ouve, transcreve, avalia e acende o farol" width="100%">

```
Discord ──Opus──> bot ──Ogg/Opus──> back-end ──> Groq Whisper ──> Groq LLM ──> Postgres ──> front-end
```

1. O bot grava cada pessoa separadamente e fecha o trecho após 100 ms de silêncio ou 9 s de fala contínua. Trechos com menos de 0,5 s são ignorados.
2. Os pacotes Opus do Discord são embalados em um arquivo Ogg, sem recodificar o áudio.
3. O back-end transcreve com `whisper-large-v3-turbo` e classifica com `openai/gpt-oss-20b`.
4. Só falas sinalizadas são salvas no banco, com texto, motivo e áudio.

O áudio de todos os trechos é enviado à [Groq](https://groq.com) para ser transcrito. Avise os participantes de que a call está sendo ouvida.

## Estrutura

| Pasta | O que é |
|---|---|
| `services/bot` | Bot do Discord |
| `services/web/backend` | API em NestJS, com Prisma e Postgres |
| `services/web/frontend` | Painel em React |
| `services/ml` | Experimento com Whisper local, fora do fluxo atual |
| `docs` | Imagens deste README e o arquivo que as gera |

## Como rodar

Você precisa de:

- Node.js 22.12 ou superior
- um banco Postgres
- uma chave da [Groq](https://console.groq.com/keys)
- uma aplicação no [Discord](https://discord.com/developers/applications), com o **Message Content Intent** ativado na aba Bot e `http://localhost:3000/api/auth/discord/redirect` cadastrado como redirect na aba OAuth2

Em cada serviço, copie `.env.example` para `.env` e preencha antes de iniciar.

**1. Back-end**, em `http://localhost:3000`

```bash
cd services/web/backend
npm install
npx prisma migrate deploy
npm run start:dev
```

**2. Bot**

```bash
cd services/bot
npm install
npm start
```

**3. Painel**, em `http://localhost:5173`

```bash
cd services/web/frontend
npm install
npm run dev
```

Convide o bot para o servidor, escolha o canal de voz no painel e envie `!start` em qualquer canal de texto do servidor.

<details>
<summary><b>Variáveis de ambiente</b></summary>

| Serviço | Variável | O que é |
|---|---|---|
| Back-end | `DATABASE_URL` | Conexão com o Postgres |
| Back-end | `GROQ_API_KEY` | Chave da Groq |
| Back-end | `JWT_SECRET` | Segredo que assina a sessão do painel |
| Back-end | `CLIENT_ID`, `CLIENT_SECRET` | Credenciais OAuth2 da aplicação no Discord |
| Back-end | `REDIRECT_URI` | Endereço de retorno do login, igual ao cadastrado no Discord |
| Back-end | `FRONTEND_URL` | Endereço do painel |
| Bot | `DISCORD_TOKEN` | Token do bot |
| Bot | `GUILD_JOIN_POST_URL` | Rota `/api/server` do back-end |
| Painel | `VITE_API_URL` | Endereço do back-end, sem `/api` |
| Painel | `VITE_DISCORD_BOT_INSTALL` | Link de convite do bot |
| Painel | `VITE_DISCORD_REDIRECT` | Link de login gerado na aba OAuth2, com os escopos `identify` e `guilds` |

</details>

## Ajustes

- **Modelos e prompt:** constantes no topo de `services/web/backend/src/modules/server/moderation.service.ts`. Se a precisão da transcrição importar mais que custo e velocidade, use `whisper-large-v3`.
- **Tamanho dos trechos:** constantes no topo de `services/bot/src/voiceRecorder.ts`.
- **Tempos:** o back-end registra a duração do Whisper e da LLM a cada fala, e o bot registra o total.

## Testes

Rode `npm test` em `services/bot` e em `services/web/backend`.
