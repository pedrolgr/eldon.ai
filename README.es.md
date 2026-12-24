<p align="center">
  <img src="docs/es/capa.png" alt="Eldon, el vigía de tus llamadas en Discord: una colina oscura con dos ojos amarillos y un faro encendido en la cima" width="100%">
</p>

<p align="center">
  <a href="README.md">🇺🇸 English</a> ·
  <a href="README.pt-BR.md">🇧🇷 Português</a> ·
  <b>🇪🇸 Español</b>
</p>

<p align="center">
  Bot de Discord que escucha canales de voz, transcribe las conversaciones en portugués o inglés<br>
  y señala lo que es inapropiado para menores de 18 años, casi en tiempo real.
</p>

<p align="center">
  <a href="#qué-hace">Qué hace</a> ·
  <a href="#sanciones">Sanciones</a> ·
  <a href="#cómo-funciona">Cómo funciona</a> ·
  <a href="#cómo-ejecutarlo">Cómo ejecutarlo</a> ·
  <a href="#seguridad">Seguridad</a> ·
  <a href="#ajustes">Ajustes</a> ·
  <a href="#pruebas">Pruebas</a>
</p>

> [!NOTE]
> Por defecto, Eldon escucha llamadas en **portugués**. Para inglés, o ambos, consulta [Idioma de la llamada](#idioma-de-la-llamada). Todavía no evalúa llamadas en español. El panel está en portugués e inglés, y los comandos y mensajes del bot en Discord están en portugués. Los ejemplos de las imágenes están traducidos.

## Qué hace

<img src="docs/es/registro.png" alt="Una frase señalada en el panel, con autor, canal, categoría, fecha, la palabra ofensiva resaltada, el motivo y el audio" width="100%">

En el chat de texto, el mensaje queda ahí para que la moderación lo lea. En una llamada, lo dicho desaparece en cuanto termina. Eldon guarda lo que pasó de la raya, con el texto, el motivo y el audio, para que un moderador lo escuche y decida qué hacer. Si quieres, también [avisa o sanciona](#sanciones) por su cuenta.

<img src="docs/es/posto.png" alt="Elección del canal de voz en el panel, con el botón Guardar canal" width="100%">

Quien es dueño del servidor o lo gestiona entra en el panel con su cuenta de Discord y elige el canal que el bot va a vigilar. Después, basta con usar los comandos en el servidor:

| Comando | Qué hace |
|---|---|
| `/eldon entrar` | Entra en el canal de voz elegido en el panel |
| `/eldon sair` | Sale del canal de voz |

Al principio, los comandos aparecen para quien tiene el permiso **Gestionar servidor**; puedes cambiarlo en **Ajustes del servidor > Integraciones**. `!start` sigue funcionando, para cualquier persona.

## Sanciones

En la pestaña de reglas del panel (**Rules** en inglés, **Regras** en portugués), eliges qué hace Eldon por su cuenta:

- **Solo registrar:** guarda el fragmento y no avisa a nadie. Es la opción inicial.
- **Avisar:** quien pasó de la raya recibe un aviso.
- **Sancionar:** aplica los pasos que definas, uno por cada vez que la misma persona pasa de la raya.

| Sanción | Qué ocurre | Permiso en Discord |
|---|---|---|
| Avisar | Solo el aviso | Ninguno |
| Silenciar en la llamada | Sigue en la llamada sin voz, durante el tiempo que indiques | Silenciar miembros |
| Sacar de la llamada | Sale de la llamada, pero puede volver | Mover miembros |
| Aislar temporalmente | No puede hablar ni escribir, hasta 28 días | Aislar temporalmente a miembros |
| Expulsar | Sale del servidor, pero puede volver con una invitación | Expulsar miembros |
| Expulsar por un tiempo | Se le banea y se le quita el baneo cuando acaba el tiempo | Banear miembros |
| Banear | No vuelve hasta que alguien lo deshaga | Banear miembros |

- **Quién cuenta:** eliges los tipos de frases y los roles que quedan fuera. El dueño, los administradores y los bots nunca reciben sanciones automáticas. Las frases de la misma persona en menos de 30 segundos cuentan como una sola vez.
- **Expulsar** no se puede usar dos veces seguidas con la misma persona.
- **A mano:** en cada registro puedes sancionar, deshacer lo que siga vigente o marcar que fue un error, lo que quita la frase de la cuenta.
- **Avisos:** en el chat de la llamada, por mensaje directo y en un canal de moderación.

El rol de Eldon tiene que estar por encima de los roles de quienes va a sancionar. Desde el panel, una persona solo puede aplicar las sanciones que ya podría aplicar en Discord.

Eldon guarda en la base de datos la hora en que acaba cada sanción y programa el final para ese momento. Si está apagado a esa hora, la voz o el baneo solo se libera cuando lo vuelvas a encender.

## Cómo funciona

<img src="docs/es/caminho.png" alt="El camino de una frase: escucha, transcribe, evalúa y enciende el faro" width="100%">

```
Discord ──Opus──> bot ──Ogg/Opus──> back-end ──> Groq Whisper ──> Groq LLM ──> Postgres ──> front-end
```

1. El bot graba a cada persona por separado y cierra el fragmento tras 100 ms de silencio o 9 s de habla continua. Los fragmentos de menos de 0,5 s se ignoran.
2. Los paquetes Opus de Discord se empaquetan en un archivo Ogg, sin recodificar el audio.
3. El back-end transcribe con `whisper-large-v3-turbo` y clasifica con `openai/gpt-oss-20b`.
4. Solo se guardan en la base de datos las frases señaladas, con texto, motivo y audio.
5. Si las reglas piden una sanción, la API avisa al bot por una conexión que este mantiene abierta, y el bot la aplica en Discord. Las sanciones hechas en el panel siguen el mismo camino.

El audio de todos los fragmentos se envía a [Groq](https://groq.com) para transcribirlo. Avisa a los participantes de que la llamada se está escuchando.

## Estructura

| Carpeta | Qué es |
|---|---|
| `services/bot` | Bot de Discord |
| `services/web/backend` | API en NestJS, con Prisma y Postgres |
| `services/web/frontend` | Panel en React |
| `services/ml` | Experimento con Whisper local, fuera del flujo actual |
| `docs` | Imágenes de los README y el archivo que las genera |

## Cómo ejecutarlo

Eldon se ejecuta en tu máquina: el bot, la API, el panel y la base de datos son tuyos. Necesitas:

- Node.js 22.12 o superior
- una base de datos Postgres vacía
- una clave de [Groq](https://console.groq.com/keys)
- una aplicación en [Discord](https://discord.com/developers/applications)

**1. Configura la aplicación en Discord**

- En la pestaña **OAuth2**, añade el redirect `http://localhost:3000/api/auth/discord/redirect` y copia el Client ID y el Client Secret.
- En la pestaña **Bot**, activa el **Message Content Intent** y copia el token.

**2. Instala y genera el `.env`**

```bash
npm install
```

```bash
npm run setup
```

`setup` instala los tres servicios, crea un único `.env` en la raíz con los secretos ya generados y dice qué falta completar (sus mensajes están en portugués: "Falta preencher no .env" muestra las variables que faltan). Puedes ejecutarlo de nuevo cuando quieras: no cambia lo que ya está completo.

**3. Inicia todo**

```bash
npm run dev
```

Abre `http://localhost:5173`, entra con Discord e invita a Eldon con el botón **Invite Eldon**. Después, elige el canal de voz en el panel y usa `/eldon entrar` en el servidor.

En el plan gratuito, Groq limita la cantidad de frases por minuto y por día; lo que supere el límite no se evalúa. Consulta [los límites de tu cuenta](https://console.groq.com/settings/limits).

### Idioma de la llamada

La variable `VOICE_LANGUAGE`, en el `.env`, define lo que Eldon escucha en todos los servidores de tu instalación:

| Valor | Qué escucha |
|---|---|
| `pt` | Portugués. Es la opción inicial |
| `en` | Inglés |
| `auto` | Portugués e inglés: el idioma de cada frase se reconoce al momento |

Esta configuración es de Eldon, y no hay nada que cambiar en tu cuenta de Groq: el Whisper que se ejecuta allí entiende varios idiomas, y es Eldon quien le dice cuál esperar. Si todos en la llamada hablan el mismo idioma, elige `pt` o `en`: según [Groq](https://console.groq.com/docs/speech-to-text), indicar el idioma mejora la precisión y la velocidad.

Reinicia `npm run dev` después de cambiarla. Si tu `.env` aún no tiene esa línea, añádela o ejecuta `npm run setup` de nuevo.

<details>
<summary><b>Variables del <code>.env</code></b></summary>

| Variable | Qué es |
|---|---|
| `CLIENT_ID`, `CLIENT_SECRET` | Credenciales de la pestaña OAuth2 en Discord |
| `DISCORD_TOKEN` | Token de la pestaña Bot en Discord |
| `GROQ_API_KEY` | Clave de Groq |
| `VOICE_LANGUAGE` | [Idioma de la llamada](#idioma-de-la-llamada): `pt`, `en` o `auto`. Por defecto: `pt` |
| `DATABASE_URL` | Conexión con Postgres |
| `JWT_SECRET` | Firma la sesión del panel. Lo genera `setup` |
| `BOT_API_KEY` | Clave que usa el bot para hablar con la API. La genera `setup` |
| `API_URL` | Dirección de la API. Por defecto: `http://localhost:3000` |
| `FRONTEND_URL` | Dirección del panel. Por defecto: `http://localhost:5173` |
| `HOST` | Opcional. Dirección en la que escucha la API. Por defecto: `127.0.0.1` |

</details>

## Seguridad

- La API solo atiende a tu propia máquina. Para abrirla a la red, define `HOST=0.0.0.0`, usa HTTPS y ajusta `API_URL`, `FRONTEND_URL` y el redirect en Discord.
- El inicio de sesión con Discord existe para mostrar a cada persona solo los servidores que gestiona. Eldon pide únicamente el permiso `guilds`, que lista los servidores.
- Las frases, los audios y las reglas de un servidor solo se abren para quien lo gestiona, y solo el bot envía audio a la API.
- El `.env` guarda el token del bot y las claves. Está en el `.gitignore`; no lo publiques.

## Ajustes

- **Modelos y prompts (uno por idioma):** constantes al inicio de `services/web/backend/src/modules/server/moderation.service.ts`. Si la precisión de la transcripción importa más que el coste y la velocidad, usa `whisper-large-v3`.
- **Tamaño de los fragmentos:** constantes al inicio de `services/bot/src/voiceRecorder.ts`.
- **Cuenta de las sanciones:** constantes al inicio de `services/web/backend/src/modules/server/punishment.service.ts`.
- **Tiempos:** el back-end registra cuánto tardan Whisper y la LLM en cada frase, y el bot registra el total.

## Pruebas

Ejecuta `npm test` en la raíz.

## Licencia

[MIT](LICENSE).
