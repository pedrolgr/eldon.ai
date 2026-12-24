import { DiscordAPIError, PermissionFlagsBits, RESTJSONErrorCodes, type Client, type Guild } from 'discord.js';
import type { Punishment, PunishmentAction, PunishmentFailure, PunishmentReport } from './backend.js';
import { describe, notifyInCall, notifyInDm, notifyModeration } from './notices.js';

/** O maior intervalo que o setTimeout aceita, cerca de 24 dias. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Se o Discord recusar o fim de uma punição, tenta de novo para não deixar ninguém preso. */
const RETRY_MS = 5 * 60 * 1000;

/** O que o próprio Eldon precisa encerrar. O castigo o Discord encerra sozinho. */
const LIFTED_BY_BOT: PunishmentAction[] = ['VOICE_MUTE', 'TEMP_BAN'];

class PunishmentError extends Error {
    constructor(readonly failure: PunishmentFailure) {
        super(failure);
    }
}

const isDiscordError = (error: unknown, ...codes: number[]) =>
    error instanceof DiscordAPIError && codes.includes(Number(error.code));

function toFailure(error: unknown): PunishmentFailure {
    if (error instanceof PunishmentError) return error.failure;
    if (isDiscordError(error, RESTJSONErrorCodes.MissingPermissions, RESTJSONErrorCodes.MissingAccess)) {
        return 'MISSING_PERMISSION';
    }
    if (isDiscordError(error, RESTJSONErrorCodes.TargetUserIsNotConnectedToVoice)) return 'NOT_IN_VOICE';
    if (isDiscordError(error, RESTJSONErrorCodes.UnknownMember)) return 'NOT_IN_SERVER';
    console.error('[Punição] Erro inesperado do Discord:', error);
    return 'DISCORD_ERROR';
}

/** Dados frescos: sem o cache, um cargo ou castigo recente não passa despercebido. */
async function fetchMember(guild: Guild, userId: string) {
    try {
        return await guild.members.fetch({ user: userId, force: true });
    } catch (error) {
        if (isDiscordError(error, RESTJSONErrorCodes.UnknownMember, RESTJSONErrorCodes.UnknownUser)) return null;
        throw error;
    }
}

async function isBanned(guild: Guild, userId: string) {
    try {
        await guild.bans.fetch({ user: userId, force: true });
        return true;
    } catch (error) {
        if (isDiscordError(error, RESTJSONErrorCodes.UnknownBan)) return false;
        throw error;
    }
}

/**
 * Aplica, agenda e desfaz punições.
 * Cada prazo vira um único timer para a hora exata; nada fica verificando o banco.
 */
export function createPunisher(client: Client, report: (id: string, report: PunishmentReport) => Promise<unknown>) {
    const received = new Set<string>();
    const queues = new Map<string, Promise<void>>();
    const timers = new Map<string, { id: string; timer: NodeJS.Timeout }>();
    /** Quem saiu da call silenciado: o Discord só deixa liberar a voz quando a pessoa volta. */
    const awaitingReturn = new Map<string, () => void>();
    let reports = Promise.resolve();

    const keyOf = ({ discordServerId, discordUserId, action }: Punishment) =>
        `${discordServerId}:${discordUserId}:${action === 'VOICE_MUTE' ? 'mute' : 'ban'}`;

    /** Um passo por vez para cada pessoa, na ordem em que chegaram. */
    function enqueue({ discordServerId, discordUserId }: Punishment, task: () => Promise<void>) {
        const key = `${discordServerId}:${discordUserId}`;
        const next = (queues.get(key) ?? Promise.resolve())
            .then(task)
            .catch((error) => console.error('[Punição]', error))
            .finally(() => {
                if (queues.get(key) === next) queues.delete(key);
            });
        queues.set(key, next);
    }

    /** Fora da fila das pessoas: com a API parada, ninguém fica silenciado além da hora. */
    function send(id: string, status: PunishmentReport['status'], failure?: PunishmentFailure) {
        const at = new Date();
        reports = reports.then(async () => {
            await report(id, { status, failure, at }).catch((error) => console.error('[Punição]', error));
        });
        return at;
    }

    function cancelTimer(key: string) {
        clearTimeout(timers.get(key)?.timer);
        timers.delete(key);
        awaitingReturn.delete(key);
    }

    function schedule(punishment: Punishment, expiresAt: number) {
        const key = keyOf(punishment);
        const wait = Math.max(expiresAt - Date.now(), 0);
        const timer = setTimeout(
            () => {
                if (wait > MAX_TIMER_MS) schedule(punishment, expiresAt);
                else enqueue(punishment, () => expire(punishment));
            },
            Math.min(wait, MAX_TIMER_MS),
        );
        cancelTimer(key);
        timers.set(key, { id: punishment.id, timer });
    }

    async function expire(punishment: Punishment) {
        // Uma punição mais nova pode ter assumido o lugar desta enquanto a fila andava.
        if (timers.get(keyOf(punishment))?.id !== punishment.id) return;
        try {
            if (await lift(punishment, () => expire(punishment))) send(punishment.id, 'EXPIRED');
        } catch (error) {
            const failure = toFailure(error);
            console.error(`[Punição] Não consegui encerrar ${describe(punishment)}: ${failure}`);
            send(punishment.id, 'APPLIED', failure);
            schedule(punishment, Date.now() + RETRY_MS);
        }
    }

    /** Devolve falso quando é preciso esperar a pessoa voltar para a call; aí `retry` roda. */
    async function lift(punishment: Punishment, retry: () => Promise<void>): Promise<boolean> {
        const key = keyOf(punishment);
        const guild = client.guilds.cache.get(punishment.discordServerId);

        if (guild && punishment.action === 'VOICE_MUTE') {
            const member = await fetchMember(guild, punishment.discordUserId);
            if (member && !member.voice.channelId) {
                awaitingReturn.set(key, () => enqueue(punishment, retry));
                return false;
            }
            await member?.voice.setMute(false, 'Eldon: fim do silêncio');
        }
        if (guild && punishment.action === 'TIMEOUT') {
            const member = await fetchMember(guild, punishment.discordUserId);
            await member?.timeout(null, 'Eldon: castigo desfeito');
        }
        if (guild && (punishment.action === 'TEMP_BAN' || punishment.action === 'BAN')) {
            await guild.bans.remove(punishment.discordUserId, 'Eldon: fim do banimento').catch((error) => {
                // Alguém já tirou o banimento pelo Discord.
                if (!isDiscordError(error, RESTJSONErrorCodes.UnknownBan)) throw error;
            });
        }
        if (punishment.action !== 'TIMEOUT') cancelTimer(key);
        return true;
    }

    async function execute(guild: Guild, punishment: Punishment) {
        const { action, discordUserId, durationSeconds } = punishment;
        const key = keyOf(punishment);
        const durationMs = (durationSeconds ?? 0) * 1000;
        const reason = `Eldon: ${punishment.reason ?? 'fala imprópria'}`.slice(0, 500);
        const member = await fetchMember(guild, discordUserId);

        // Confere antes de avisar: ninguém recebe a mensagem de uma punição que não vai acontecer.
        const assertPower = (permission: bigint, canAct = member?.manageable ?? true) => {
            if (!guild.members.me?.permissions.has(permission)) throw new PunishmentError('MISSING_PERMISSION');
            if (!canAct) throw new PunishmentError('ROLE_TOO_HIGH');
        };

        switch (action) {
            case 'ALERT': {
                const delivered = await Promise.all([notifyInCall(guild, punishment), notifyInDm(guild, punishment)]);
                if (!delivered.includes(true)) throw new PunishmentError('NOT_DELIVERED');
                return;
            }
            case 'VOICE_MUTE':
                if (!member) throw new PunishmentError('NOT_IN_SERVER');
                if (!member.voice.channelId) throw new PunishmentError('NOT_IN_VOICE');
                // Silenciada por outra pessoa: o Eldon não assume um silêncio que não é dele.
                if (member.voice.serverMute && !timers.has(key)) throw new PunishmentError('ALREADY_PUNISHED');
                await member.voice.setMute(true, reason);
                return;
            case 'VOICE_DISCONNECT':
                if (!member) throw new PunishmentError('NOT_IN_SERVER');
                if (!member.voice.channelId) throw new PunishmentError('NOT_IN_VOICE');
                await member.voice.disconnect(reason);
                return;
            case 'TIMEOUT':
                if (!member) throw new PunishmentError('NOT_IN_SERVER');
                assertPower(PermissionFlagsBits.ModerateMembers, member.moderatable);
                if ((member.communicationDisabledUntilTimestamp ?? 0) > Date.now() + durationMs) {
                    throw new PunishmentError('ALREADY_PUNISHED');
                }
                await member.timeout(durationMs, reason);
                if (member.voice.channelId) await member.voice.disconnect(reason).catch(() => undefined);
                return;
            case 'KICK':
                if (!member) throw new PunishmentError('NOT_IN_SERVER');
                assertPower(PermissionFlagsBits.KickMembers);
                // Depois de sair, a pessoa pode não ter mais servidor em comum para receber a mensagem.
                await notifyInDm(guild, punishment);
                await member.kick(reason);
                return;
            case 'TEMP_BAN':
            case 'BAN':
                assertPower(PermissionFlagsBits.BanMembers);
                if (!timers.has(key) && (await isBanned(guild, discordUserId))) {
                    throw new PunishmentError('ALREADY_PUNISHED');
                }
                if (member) await notifyInDm(guild, punishment);
                await guild.bans.create(discordUserId, { reason });
                return;
        }
    }

    async function apply(punishment: Punishment) {
        const { id, action, durationSeconds } = punishment;
        const guild = client.guilds.cache.get(punishment.discordServerId);

        try {
            if (!guild) throw new PunishmentError('NOT_IN_SERVER');
            await execute(guild, punishment);
        } catch (error) {
            const failure = toFailure(error);
            console.warn(`[Punição] ${punishment.discordUsername}: ${describe(punishment)} falhou (${failure})`);
            send(id, 'FAILED', failure);
            return;
        }

        const appliedAt = send(id, 'APPLIED');
        console.log(`[Punição] ${punishment.discordUsername}: ${describe(punishment)}`);

        // O banimento definitivo cancela o fim de uma expulsão por tempo.
        if (action === 'BAN') cancelTimer(keyOf(punishment));
        if (LIFTED_BY_BOT.includes(action)) {
            schedule(punishment, appliedAt.getTime() + (durationSeconds ?? 0) * 1000);
        }

        const wasWarned = ['ALERT', 'KICK', 'TEMP_BAN', 'BAN'].includes(action);
        await Promise.all([
            action !== 'ALERT' && notifyInCall(guild, punishment),
            !wasWarned && notifyInDm(guild, punishment),
            notifyModeration(guild, punishment),
        ]);
    }

    async function undo(punishment: Punishment) {
        try {
            if (!(await lift(punishment, () => undo(punishment)))) {
                send(punishment.id, 'REVERTING');
                return;
            }
        } catch (error) {
            send(punishment.id, 'APPLIED', toFailure(error));
            return;
        }
        send(punishment.id, 'REVERTED');

        const guild = client.guilds.cache.get(punishment.discordServerId);
        if (guild) await notifyModeration(guild, punishment, true);
    }

    return {
        /** Recebe da API uma punição nova, uma a desfazer ou uma que já valia antes de o bot ligar. */
        handle(punishment: Punishment) {
            if (punishment.status === 'PENDING' && !received.has(punishment.id)) {
                // Ao reconectar, a API reenvia o que ainda não foi respondido.
                received.add(punishment.id);
                enqueue(punishment, () => apply(punishment));
            }
            if (punishment.status === 'REVERTING') enqueue(punishment, () => undo(punishment));
            if (
                punishment.status === 'APPLIED' &&
                punishment.expiresAt &&
                timers.get(keyOf(punishment))?.id !== punishment.id
            ) {
                schedule(punishment, Date.parse(punishment.expiresAt));
            }
        },

        /** A pessoa entrou em uma call: se o silêncio dela já acabou, libera a voz. */
        handleVoiceReturn(guildId: string, userId: string) {
            const key = `${guildId}:${userId}:mute`;
            const release = awaitingReturn.get(key);
            awaitingReturn.delete(key);
            release?.();
        },
    };
}
