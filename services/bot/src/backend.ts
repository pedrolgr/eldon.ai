export interface ServerSettings {
    discordChannelId: string | null;
}

export interface ServerSnapshot {
    discordServerId: string;
    name: string;
    channels: { id: string; name: string; type: number; position: number; parentId: string | null }[];
    roles: { id: string; name: string }[];
    botPermissions: string;
}

export interface AudioInput {
    discordServerId: string;
    discordChannelId: string;
    discordUserId: string;
    discordUsername: string;
    roleIds: string[];
    /** Dono, administradores e bots não são punidos automaticamente. */
    isProtected: boolean;
    audio: Buffer;
}

export interface ModerationResult {
    transcription: string;
    /** Nula quando a fala é adequada. */
    category: string | null;
    reason: string | null;
}

export type PunishmentAction =
    | 'ALERT'
    | 'VOICE_MUTE'
    | 'VOICE_DISCONNECT'
    | 'TIMEOUT'
    | 'KICK'
    | 'TEMP_BAN'
    | 'BAN';

export type PunishmentFailure =
    | 'NOT_IN_SERVER'
    | 'NOT_IN_VOICE'
    | 'MISSING_PERMISSION'
    | 'ROLE_TOO_HIGH'
    | 'ALREADY_PUNISHED'
    | 'NOT_DELIVERED'
    | 'DISCORD_ERROR';

export interface Step {
    action: PunishmentAction;
    durationSeconds: number | null;
}

export interface Punishment extends Step {
    id: string;
    status: 'PENDING' | 'APPLIED' | 'REVERTING';
    expiresAt: string | null;
    automatic: boolean;
    discordServerId: string;
    discordUserId: string;
    discordUsername: string;
    discordChannelId: string;
    originalText: string;
    reason: string | null;
    offenseNumber: number | null;
    nextStep: Step | null;
    notifyInCall: boolean;
    notifyInDm: boolean;
    logChannelId: string | null;
}

export interface PunishmentReport {
    status: 'APPLIED' | 'FAILED' | 'REVERTING' | 'REVERTED' | 'EXPIRED';
    failure?: PunishmentFailure;
    at: Date;
}

const RETRY_MS = 2000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const urlOf = (path: string) => `${process.env.API_URL || 'http://localhost:3000'}/api/bot${path}`;
const authorization = () => ({ Authorization: `Bearer ${process.env.BOT_API_KEY}` });

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    const response = await fetch(urlOf(path), {
        method,
        headers: {
            ...authorization(),
            ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        },
        body: isForm ? body : JSON.stringify(body),
    });
    const text = await response.text();

    if (!response.ok) {
        throw new Error(`${method} ${path} falhou (${response.status}): ${text}`);
    }

    return (text ? JSON.parse(text) : null) as T;
}

export const getServerSettings = (discordServerId: string) =>
    request<ServerSettings | null>(`/servers/${discordServerId}`);

export const getActiveServerIds = () => request<string[]>('/servers/active');

/** Insiste enquanto a API estiver fora do ar; os outros erros são de configuração. */
async function untilOnline<T>(task: () => Promise<T>): Promise<T> {
    while (true) {
        try {
            return await task();
        } catch (error) {
            // O fetch lança TypeError quando não há conexão.
            if (!(error instanceof TypeError)) throw error;
            await wait(RETRY_MS);
        }
    }
}

/** Espera a API subir, já que os serviços iniciam juntos. */
export const waitForBackend = () => untilOnline(getActiveServerIds);

/** Conta para a API o que aconteceu com a punição, mesmo que ela demore a voltar. */
export const reportPunishment = (id: string, report: PunishmentReport) =>
    untilOnline(() => request(`/punishments/${id}`, 'PATCH', report));

/** Mantém uma conexão aberta: a API avisa na hora, sem o bot ficar perguntando. */
export async function listenPunishments(onPunishment: (punishment: Punishment) => void) {
    while (true) {
        try {
            const response = await fetch(urlOf('/events'), { headers: authorization() });
            if (!response.ok || !response.body) throw new Error(`resposta ${response.status}`);

            let buffer = '';
            for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
                const events = (buffer + chunk).split('\n\n');
                buffer = events.pop() ?? '';

                for (const event of events) {
                    const data = /^event: punishment$/m.test(event) && /^data: (.+)$/m.exec(event)?.[1];
                    if (data) onPunishment(JSON.parse(data) as Punishment);
                }
            }
        } catch (error) {
            console.warn('[Punição] Sem conexão com a API, tentando de novo:', (error as Error).message);
        }
        await wait(RETRY_MS);
    }
}

export const registerServer = (discordServerId: string, name: string) =>
    request('/servers', 'POST', { discordServerId, name, botAddedAt: new Date() });

export const deactivateServers = (discordServerIds: string[]) =>
    request('/servers/deactivate', 'PATCH', { discordServerIds });

export const syncServer = (server: ServerSnapshot) => request('/servers/sync', 'POST', server);

export function moderateAudio({ audio, ...fields }: AudioInput) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        // Listas viram texto separado por vírgula.
        form.set(name, String(value));
    }
    form.set('audio', new Blob([new Uint8Array(audio)], { type: 'audio/ogg' }), 'audio.ogg');

    return request<ModerationResult>('/audio', 'POST', form);
}
