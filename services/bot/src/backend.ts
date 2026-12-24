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
    const baseUrl = process.env.GUILD_JOIN_POST_URL?.replace(/\/+$/, '');
    if (!baseUrl) {
        throw new Error('GUILD_JOIN_POST_URL não configurada.');
    }

    const isForm = body instanceof FormData;
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
        body: isForm ? body : JSON.stringify(body),
    });
    const text = await response.text();

    if (!response.ok) {
        throw new Error(`${method} ${path} falhou (${response.status}): ${text}`);
    }

    return (text ? JSON.parse(text) : null) as T;
}

export const getServerSettings = (discordServerId: string) =>
    request<ServerSettings | null>(`/${discordServerId}`);

export const getActiveServerIds = () => request<string[]>('/active');

export const registerServer = (discordServerId: string, name: string) =>
    request('', 'POST', { discordServerId, name, botAddedAt: new Date() });

export const deactivateServers = (discordServerIds: string[]) =>
    request('/bulk-deactivate', 'PATCH', { discordServerIds });

export const syncChannels = (discordServerId: string, name: string, channels: VoiceChannel[]) =>
    request('/channels/sync', 'POST', { discordServerId, name, channels });

export function moderateAudio({ audio, ...fields }: AudioInput) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        form.set(name, value);
    }
    form.set('audio', new Blob([new Uint8Array(audio)], { type: 'audio/ogg' }), 'audio.ogg');

    return request<ModerationResult>('/audio/orchestrate', 'POST', form);
}
