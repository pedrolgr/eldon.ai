<p align="center">
  <img src="docs/pt-BR/capa.png" alt="Eldon, o vigia da sua call no Discord: uma colina escura com dois olhos amarelos e um farol aceso no topo" width="100%">
</p>

<p align="center">
  <a href="README.md">🇺🇸 English</a> ·
  <b>🇧🇷 Português</b> ·
  <a href="README.es.md">🇪🇸 Español</a>
</p>

<p align="center">
  Bot do Discord que ouve canais de voz, transcreve as conversas em português ou inglês<br>
  e sinaliza falas impróprias para menores de 18 anos, quase em tempo real.
</p>

<p align="center">
  <a href="#o-que-ele-faz">O que ele faz</a> ·
  <a href="#punições">Punições</a> ·
  <a href="#como-funciona">Como funciona</a> ·
  <a href="#como-rodar">Como rodar</a> ·
  <a href="#segurança">Segurança</a> ·
  <a href="#ajustes">Ajustes</a> ·
  <a href="#testes">Testes</a>
</p>

## Vídeo

https://github.com/user-attachments/assets/312ad6c9-dbc1-4453-9396-692a4ee52b77

## O que ele faz

<img src="docs/pt-BR/registro.png" alt="Uma fala sinalizada no painel, com autor, canal, data, a palavra ofensiva destacada, o motivo e o áudio" width="100%">

No chat de texto, a mensagem fica lá para a moderação ler. Na call, a fala some assim que termina. O Eldon guarda as falas que passaram do limite, com o texto, o motivo e o áudio, para um moderador ouvir e decidir o que fazer. Se você quiser, ele também [avisa ou pune](#punições) sozinho.

<img src="docs/pt-BR/posto.png" alt="Escolha do canal de voz no painel, com o botão Salvar canal" width="100%">

Quem é dono ou gerencia o servidor entra no painel com a conta do Discord e escolhe o canal que o bot vai acompanhar. Depois, é só usar os comandos no servidor:

| Comando | O que faz |
|---|---|
| `/eldon entrar` | Entra no canal de voz escolhido no painel |
| `/eldon sair` | Sai do canal de voz |

De início, os comandos aparecem para quem tem a permissão **Gerenciar servidor**; dá para mudar em **Configurações do servidor > Integrações**. O `!start` continua funcionando, para qualquer pessoa.

## Punições

Na aba **Regras** do painel, você escolhe o que o Eldon faz sozinho:

- **Só registrar:** guarda o trecho e não avisa ninguém. É como ele vem.
- **Alertar:** quem passou do limite recebe um aviso.
- **Punir:** aplica as etapas que você montar, uma para cada vez que a mesma pessoa passa do limite.

| Punição | O que acontece | Permissão no Discord |
|---|---|---|
| Alertar | Só o aviso | Nenhuma |
| Silenciar na call | Fica na call sem voz, pelo tempo que você digitar | Silenciar membros |
| Tirar da call | Sai da call, mas pode voltar | Mover membros |
| Colocar de castigo | Não fala nem escreve, por até 28 dias | Colocar membros de castigo |
| Expulsar | Sai do servidor, mas pode voltar com um convite | Expulsar membros |
| Expulsar por um tempo | É banido e desbanido quando o tempo acaba | Banir membros |
| Banir | Não volta até alguém desfazer | Banir membros |

- **Quem conta:** você escolhe os tipos de fala e os cargos que ficam de fora. Dono, administradores e bots nunca são punidos automaticamente. Falas da mesma pessoa em menos de 30 segundos valem como uma vez só.
- **Expulsar** não pode ser usado duas vezes seguidas com a mesma pessoa.
- **À mão:** em cada registro dá para punir, desfazer o que ainda vale ou marcar que foi engano, o que tira a fala da contagem.
- **Avisos:** na conversa da call, por mensagem direta e em um canal da moderação.

O cargo do Eldon precisa estar acima dos cargos de quem ele vai punir. Uma pessoa só consegue punir pelo painel com o que ela mesma já pode fazer no Discord.

O Eldon guarda no banco a hora em que cada punição acaba e agenda o fim para aquele momento. Se ele estiver desligado nessa hora, a voz ou o banimento só é liberado quando você o ligar de novo.

## Como funciona

<img src="docs/pt-BR/caminho.png" alt="O caminho de uma frase: ouve, transcreve, avalia e acende o farol" width="100%">

```
Discord ──Opus──> bot ──Ogg/Opus──> back-end ──> Groq Whisper ──> Groq LLM ──> Postgres ──> front-end
```

1. O bot grava cada pessoa separadamente e fecha o trecho após 100 ms de silêncio ou 9 s de fala contínua. Trechos com menos de 0,5 s são ignorados.
2. Os pacotes Opus do Discord são embalados em um arquivo Ogg, sem recodificar o áudio.
3. O back-end transcreve com `whisper-large-v3-turbo` e classifica com `openai/gpt-oss-20b`.
4. Só falas sinalizadas são salvas no banco, com texto, motivo e áudio.
5. Se as regras mandarem punir, a API avisa o bot por uma conexão que ele mantém aberta, e o bot aplica no Discord. As punições feitas no painel seguem o mesmo caminho.

O áudio de todos os trechos é enviado à [Groq](https://groq.com) para ser transcrito. Avise os participantes de que a call está sendo ouvida.

## Estrutura

| Pasta | O que é |
|---|---|
| `services/bot` | Bot do Discord |
| `services/web/backend` | API em NestJS, com Prisma e Postgres |
| `services/web/frontend` | Painel em React |
| `services/ml` | Experimento com Whisper local, fora do fluxo atual |
| `docs` | Imagens dos READMEs e o arquivo que as gera |

## Como rodar

O Eldon roda na sua máquina: o bot, a API, o painel e o banco são seus. Você precisa de:

- Node.js 22.12 ou superior
- um banco Postgres vazio
- uma chave da [Groq](https://console.groq.com/keys)
- uma aplicação no [Discord](https://discord.com/developers/applications)

**1. Configure a aplicação no Discord**

- Na aba **OAuth2**, cadastre o redirect `http://localhost:3000/api/auth/discord/redirect` e copie o Client ID e o Client Secret.
- Na aba **Bot**, ative o **Message Content Intent** e copie o token.

**2. Instale e gere o `.env`**

```bash
npm install
```

```bash
npm run setup
```

O `setup` instala os três serviços, cria um único `.env` na raiz com os segredos já gerados e diz o que falta preencher. Pode rodar de novo quando quiser: ele não altera o que já está preenchido.

**3. Inicie tudo**

```bash
npm run dev
```

Abra `http://localhost:5173`, entre com o Discord e use **Convidar o Eldon**. Depois, escolha o canal de voz no painel e use `/eldon entrar` no servidor.

No plano gratuito, a Groq limita a quantidade de falas por minuto e por dia; o que passar do limite não é avaliado. Veja [os limites da sua conta](https://console.groq.com/settings/limits).

### Idioma da call

A variável `VOICE_LANGUAGE`, no `.env`, define o que o Eldon ouve em todos os servidores da sua instalação:

| Valor | O que ele ouve |
|---|---|
| `pt` | Português. É como ele vem |
| `en` | Inglês |
| `auto` | Português e inglês: o idioma de cada fala é reconhecido na hora |

Essa configuração é do Eldon, e não há nada para mudar na sua conta da Groq: o Whisper que roda lá entende vários idiomas, e é o Eldon que diz qual esperar. Se todos na call falam o mesmo idioma, prefira `pt` ou `en`: segundo a [Groq](https://console.groq.com/docs/speech-to-text), informar o idioma melhora a precisão e a velocidade.

Reinicie o `npm run dev` depois de mudar. Se o seu `.env` ainda não tem essa linha, adicione-a ou rode `npm run setup` de novo.

<details>
<summary><b>Variáveis do <code>.env</code></b></summary>

| Variável | O que é |
|---|---|
| `CLIENT_ID`, `CLIENT_SECRET` | Credenciais da aba OAuth2 no Discord |
| `DISCORD_TOKEN` | Token da aba Bot no Discord |
| `GROQ_API_KEY` | Chave da Groq |
| `VOICE_LANGUAGE` | [Idioma da call](#idioma-da-call): `pt`, `en` ou `auto`. Padrão: `pt` |
| `DATABASE_URL` | Conexão com o Postgres |
| `JWT_SECRET` | Assina a sessão do painel. Gerado pelo `setup` |
| `BOT_API_KEY` | Chave que o bot usa para falar com a API. Gerada pelo `setup` |
| `API_URL` | Endereço da API. Padrão: `http://localhost:3000` |
| `FRONTEND_URL` | Endereço do painel. Padrão: `http://localhost:5173` |
| `HOST` | Opcional. Endereço em que a API escuta. Padrão: `127.0.0.1` |

</details>

## Segurança

- A API só atende a própria máquina. Para abrir à rede, defina `HOST=0.0.0.0`, use HTTPS e ajuste `API_URL`, `FRONTEND_URL` e o redirect no Discord.
- O login com o Discord existe para mostrar a cada pessoa só os servidores que ela gerencia. O Eldon pede apenas a permissão `guilds`, que lista os servidores.
- As falas, os áudios e as regras de um servidor só abrem para quem o gerencia, e só o bot envia áudio para a API.
- O `.env` guarda o token do bot e as chaves. Ele está no `.gitignore`; não o publique.

## Ajustes

- **Modelos e prompts (um por idioma):** constantes no topo de `services/web/backend/src/modules/server/moderation.service.ts`. Se a precisão da transcrição importar mais que custo e velocidade, use `whisper-large-v3`.
- **Tamanho dos trechos:** constantes no topo de `services/bot/src/voiceRecorder.ts`.
- **Contagem das punições:** constantes no topo de `services/web/backend/src/modules/server/punishment.service.ts`.
- **Tempos:** o back-end registra a duração do Whisper e da LLM a cada fala, e o bot registra o total.

## Testes

Rode `npm test` na raiz.

## Licença

[MIT](LICENSE).
