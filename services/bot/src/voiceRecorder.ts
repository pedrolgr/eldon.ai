import { EndBehaviorType, type VoiceConnection } from '@discordjs/voice';
import { PermissionFlagsBits, type Guild, type GuildMember } from 'discord.js';
import { moderateAudio } from './backend.js';
import { createOggOpus } from './oggOpus.js';

const PACKETS_PER_SECOND = 50; // cada pacote Opus do Discord tem 20ms
const MIN_PACKETS = PACKETS_PER_SECOND * 0.5;
const MAX_PACKETS = PACKETS_PER_SECOND * 9;
const SILENCE_MS = 100;

/** Na dúvida (pessoa não encontrada), registra sem punir. */
const isProtected = (guild: Guild, member: GuildMember | null) =>
    !member ||
    member.user.bot ||
    member.id === guild.ownerId ||
    member.permissions.has(PermissionFlagsBits.Administrator);

export function recordVoice(connection: VoiceConnection, guild: Guild) {
    const { receiver } = connection;

    const moderate = async (userId: string, packets: Buffer[]) => {
        const discordChannelId = connection.joinConfig.channelId;
        if (!discordChannelId) return;

        try {
            const member = await guild.members.fetch(userId).catch(() => null);
            const discordUsername = member?.displayName ?? userId;
            const startedAt = performance.now();

            const result = await moderateAudio({
                discordServerId: guild.id,
                discordChannelId,
                discordUserId: userId,
                discordUsername,
                roleIds: member ? [...member.roles.cache.keys()] : [],
                isProtected: isProtected(guild, member),
                audio: createOggOpus(packets),
            });

            const elapsed = Math.round(performance.now() - startedAt);
            const verdict = result.category ? `SINALIZADO: ${result.reason}` : 'ok';
            console.log(`[Voice] ${discordUsername} (${elapsed}ms, ${verdict}): ${result.transcription}`);
        } catch (error) {
            console.error(`[Voice] Erro ao processar áudio de ${userId}:`, error);
        }
    };

    const listen = (userId: string) => {
        if (receiver.subscriptions.has(userId)) return;

        const stream = receiver.subscribe(userId, {
            end: { behavior: EndBehaviorType.AfterSilence, duration: SILENCE_MS },
        });
        let packets: Buffer[] = [];
        let isContinuation = false;

        stream.on('data', (packet: Buffer) => {
            packets.push(packet);

            if (packets.length >= MAX_PACKETS) {
                void moderate(userId, packets);
                packets = [];
                isContinuation = true;
            }
        });

        stream.on('error', (error) => console.error(`[Voice] Erro no áudio de ${userId}:`, error));

        stream.on('close', () => {
            // O fim de uma fala longa é enviado mesmo se for curto, para não perder palavras.
            if (packets.length >= MIN_PACKETS || (isContinuation && packets.length > 0)) {
                void moderate(userId, packets);
            }

            // Quem volta a falar logo após o silêncio não gera um novo evento "start".
            if (receiver.speaking.users.has(userId)) listen(userId);
        });
    };

    receiver.speaking.on('start', listen);
}
