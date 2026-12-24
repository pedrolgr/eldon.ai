<p align="center">
  <img src="docs/en/capa.png" alt="Eldon, the lookout for your Discord calls: a dark hill with two yellow eyes and a lit beacon on top" width="100%">
</p>

<p align="center">
  <b>🇺🇸 English</b> ·
  <a href="README.pt-BR.md">🇧🇷 Português</a> ·
  <a href="README.es.md">🇪🇸 Español</a>
</p>

<p align="center">
  A Discord bot that listens to voice channels, transcribes conversations in Portuguese or English<br>
  and flags speech unsuitable for under-18s, in near real time.
</p>

<p align="center">
  <a href="#what-it-does">What it does</a> ·
  <a href="#punishments">Punishments</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#security">Security</a> ·
  <a href="#tuning">Tuning</a> ·
  <a href="#tests">Tests</a>
</p>

> [!NOTE]
> Eldon listens to calls in **Portuguese** by default. For English, or both, see [Call language](#call-language). The dashboard is available in English and Portuguese; the bot's commands and messages on Discord are in Portuguese. The examples in the images are translated.

## Video

https://github.com/user-attachments/assets/56be393d-8077-46a6-9bcc-924d8c29b625

## What it does

<img src="docs/en/registro.png" alt="A flagged sentence in the dashboard, with the speaker, channel, category, date, the offensive word highlighted, the reason and the audio" width="100%">

In a text chat, the message stays there for moderators to read. On a call, speech is gone as soon as it ends. Eldon keeps whatever crossed the line, with the text, the reason and the audio, so a moderator can listen and decide what to do. If you want, it can also [warn or punish](#punishments) on its own.

<img src="docs/en/posto.png" alt="Choosing the voice channel in the dashboard, with the Save channel button" width="100%">

Whoever owns or manages the server logs in to the dashboard with their Discord account and picks the channel the bot will watch. After that, just use the commands in the server:

| Command | What it does |
|---|---|
| `/eldon entrar` | Joins the voice channel chosen in the dashboard |
| `/eldon sair` | Leaves the voice channel |

At first, the commands show up for people with the **Manage Server** permission; you can change that in **Server Settings > Integrations**. `!start` still works, for anyone.

## Punishments

In the dashboard's **Rules** tab, you choose what Eldon does on its own:

- **Only record:** keeps the clip and notifies nobody. This is the default.
- **Warn:** whoever crossed the line gets a notice.
- **Punish:** applies the steps you set up, one for each time the same person crosses the line.

| Punishment | What happens | Discord permission |
|---|---|---|
| Warn | Just the notice | None |
| Mute in the call | Stays in the call without a voice, for as long as you set | Mute Members |
| Remove from the call | Leaves the call, but can come back | Move Members |
| Time out | Can't speak or type, for up to 28 days | Timeout Members |
| Kick | Leaves the server, but can return with an invite | Kick Members |
| Kick for a while | Is banned, then unbanned when time runs out | Ban Members |
| Ban | Can't return until someone undoes it | Ban Members |

- **Who counts:** you choose the kinds of speech and the roles that are left out. The owner, administrators and bots are never punished automatically. Lines from the same person within 30 seconds count as one.
- **Kick** can't be used twice in a row on the same person.
- **By hand:** on each record you can punish, undo whatever is still in force, or mark it as a mistake, which takes the line out of the count.
- **Notices:** in the call's chat, by direct message and in a moderation channel.

Eldon's role must be above the roles of the people it will punish. From the dashboard, a person can only apply punishments they could already apply on Discord themselves.

Eldon stores the time each punishment ends in the database and schedules its end for that moment. If it is off at that time, the voice or the ban is only released when you turn it back on.

## How it works

<img src="docs/en/caminho.png" alt="The path of a sentence: listens, transcribes, weighs it and lights the beacon" width="100%">

```
Discord ──Opus──> bot ──Ogg/Opus──> back end ──> Groq Whisper ──> Groq LLM ──> Postgres ──> front end
```

1. The bot records each person separately and closes the clip after 100 ms of silence or 9 s of continuous speech. Clips shorter than 0.5 s are ignored.
2. Discord's Opus packets are wrapped in an Ogg file, without re-encoding the audio.
3. The back end transcribes with `whisper-large-v3-turbo` and classifies with `openai/gpt-oss-20b`.
4. Only flagged speech is saved to the database, with its text, reason and audio.
5. If the rules call for a punishment, the API tells the bot through a connection the bot keeps open, and the bot applies it on Discord. Punishments made in the dashboard follow the same path.

The audio of every clip is sent to [Groq](https://groq.com) to be transcribed. Let participants know that the call is being listened to.

## Structure

| Folder | What it is |
|---|---|
| `services/bot` | Discord bot |
| `services/web/backend` | NestJS API, with Prisma and Postgres |
| `services/web/frontend` | React dashboard |
| `services/ml` | Experiment with a local Whisper, outside the current flow |
| `docs` | Images for the READMEs and the file that generates them |

## Getting started

Eldon runs on your machine: the bot, the API, the dashboard and the database are yours. You need:

- Node.js 22.12 or later
- an empty Postgres database
- a [Groq](https://console.groq.com/keys) key
- a [Discord](https://discord.com/developers/applications) application

**1. Set up the application on Discord**

- In the **OAuth2** tab, add the redirect `http://localhost:3000/api/auth/discord/redirect` and copy the Client ID and Client Secret.
- In the **Bot** tab, turn on the **Message Content Intent** and copy the token.

**2. Install and generate the `.env`**

```bash
npm install
```

```bash
npm run setup
```

`setup` installs the three services, creates a single `.env` at the root with the secrets already generated, and tells you what is left to fill in (its messages are in Portuguese: "Falta preencher no .env" lists the missing variables). Run it again whenever you like: it doesn't change what is already filled in.

**3. Start everything**

```bash
npm run dev
```

Open `http://localhost:5173`, log in with Discord and use **Invite Eldon**. Then pick the voice channel in the dashboard and use `/eldon entrar` in the server.

On the free plan, Groq limits the amount of speech per minute and per day; anything over the limit isn't evaluated. See [your account's limits](https://console.groq.com/settings/limits).

### Call language

`VOICE_LANGUAGE`, in the `.env`, sets what Eldon listens to on every server of your installation:

| Value | What it listens to |
|---|---|
| `pt` | Portuguese. This is the default |
| `en` | English |
| `auto` | Portuguese and English: the language of each sentence is recognized on its own |

This setting belongs to Eldon, and there is nothing to change in your Groq account: the Whisper model that runs there understands several languages, and Eldon tells it which one to expect. If everyone on the call speaks the same language, prefer `pt` or `en`: according to [Groq](https://console.groq.com/docs/speech-to-text), giving the language improves accuracy and speed.

Restart `npm run dev` after changing it. If your `.env` doesn't have this line yet, add it or run `npm run setup` again.

<details>
<summary><b><code>.env</code> variables</b></summary>

| Variable | What it is |
|---|---|
| `CLIENT_ID`, `CLIENT_SECRET` | Credentials from the OAuth2 tab on Discord |
| `DISCORD_TOKEN` | Token from the Bot tab on Discord |
| `GROQ_API_KEY` | Groq key |
| `VOICE_LANGUAGE` | [Call language](#call-language): `pt`, `en` or `auto`. Default: `pt` |
| `DATABASE_URL` | Postgres connection |
| `JWT_SECRET` | Signs the dashboard session. Generated by `setup` |
| `BOT_API_KEY` | Key the bot uses to talk to the API. Generated by `setup` |
| `API_URL` | API address. Default: `http://localhost:3000` |
| `FRONTEND_URL` | Dashboard address. Default: `http://localhost:5173` |
| `HOST` | Optional. Address the API listens on. Default: `127.0.0.1` |

</details>

## Security

- The API only serves your own machine. To open it to the network, set `HOST=0.0.0.0`, use HTTPS and adjust `API_URL`, `FRONTEND_URL` and the redirect on Discord.
- Discord login exists to show each person only the servers they manage. Eldon asks only for the `guilds` permission, which lists servers.
- A server's flagged speech, audio and rules only open for those who manage it, and only the bot sends audio to the API.
- The `.env` holds the bot token and the keys. It is in `.gitignore`; don't publish it.

## Tuning

- **Models and prompts (one per language):** constants at the top of `services/web/backend/src/modules/server/moderation.service.ts`. If transcription accuracy matters more than cost and speed, use `whisper-large-v3`.
- **Clip length:** constants at the top of `services/bot/src/voiceRecorder.ts`.
- **Punishment count:** constants at the top of `services/web/backend/src/modules/server/punishment.service.ts`.
- **Timings:** the back end logs how long Whisper and the LLM take for each clip, and the bot logs the total.

## Tests

Run `npm test` at the root.

## License

[MIT](LICENSE).
