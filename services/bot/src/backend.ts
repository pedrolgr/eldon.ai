export interface ServerSettings {
    discordChannelId: string | null;
}

export interface VoiceChannel {
    id: string;
    name: string;
    type: number;
    position: number;
    parentId: string | null;
}

export interface AudioInput {
    discordServerId: string;
    discordChannelId: string;
    discordUserId: string;
    discordUsername: string;
    audio: Buffer;
}

export interface ModerationResult {
    transcription: string;
    isInappropriate: boolean;
    reason: string | null;
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    const response = await fetch(`${process.env.API_URL || 'http://localhost:3000'}/api/bot${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${process.env.BOT_API_KEY}`,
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

/** Espera a API subir, já que os serviços iniciam juntos. */
export async function waitForBackend() {
    while (true) {
        try {
            return await getActiveServerIds();
        } catch (error) {
            // O fetch lança TypeError quando não há conexão; os outros erros são de configuração.
            if (!(error instanceof TypeError)) throw error;
            await new Promise((resolve) => setTimeout(resolve, 1000));
        }
    }
}

export const registerServer = (discordServerId: string, name: string) =>
    request('/servers', 'POST', { discordServerId, name, botAddedAt: new Date() });

export const deactivateServers = (discordServerIds: string[]) =>
    request('/servers/deactivate', 'PATCH', { discordServerIds });

export const syncChannels = (discordServerId: string, name: string, channels: VoiceChannel[]) =>
    request('/servers/channels', 'POST', { discordServerId, name, channels });

export function moderateAudio({ audio, ...fields }: AudioInput) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        form.set(name, value);
    }
    form.set('audio', new Blob([new Uint8Array(audio)], { type: 'audio/ogg' }), 'audio.ogg');

    return request<ModerationResult>('/audio', 'POST', form);
}
