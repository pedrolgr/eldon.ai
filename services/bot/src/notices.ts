import { escapeMarkdown, type Guild, type MessageCreateOptions } from 'discord.js';
import type { Punishment, Step } from './backend.js';

const MAX_TRANSCRIPT = 1000;

const UNITS = [
    { seconds: 86400, one: 'dia', many: 'dias' },
    { seconds: 3600, one: 'hora', many: 'horas' },
    { seconds: 60, one: 'minuto', many: 'minutos' },
];
const list = new Intl.ListFormat('pt-BR');

export function formatDuration(total: number) {
    let rest = total;
    const parts = UNITS.flatMap(({ seconds, one, many }) => {
        const amount = Math.floor(rest / seconds);
        rest %= seconds;
        return amount > 0 ? [`${amount} ${amount === 1 ? one : many}`] : [];
    });
    return list.format(parts);
}

export function describe({ action, durationSeconds }: Step) {
    const duration = formatDuration(durationSeconds ?? 0);
    switch (action) {
        case 'ALERT':
            return 'alerta';
        case 'VOICE_MUTE':
            return `silêncio na call por ${duration}`;
        case 'VOICE_DISCONNECT':
            return 'saída da call';
        case 'TIMEOUT':
            return `castigo no servidor por ${duration}`;
        case 'KICK':
            return 'expulsão do servidor';
        case 'TEMP_BAN':
            return `expulsão do servidor por ${duration}`;
        case 'BAN':
            return 'banimento do servidor';
    }
}

const reasonOf = ({ reason }: Punishment) =>
    reason ? ` Motivo: ${escapeMarkdown(reason.replace(/\.$/, ''))}.` : '';

function personText(punishment: Punishment) {
    if (punishment.action !== 'ALERT') return `punição: ${describe(punishment)}.${reasonOf(punishment)}`;

    const next = punishment.nextStep ? ` Na próxima: ${describe(punishment.nextStep)}.` : '';
    return `cuidado com o que você fala na call.${reasonOf(punishment)}${next}`;
}

/** Um aviso que não chega (DM fechada, canal sem permissão) não derruba a punição. */
async function deliver(label: string, message: Promise<unknown> | undefined) {
    if (!message) return false;
    try {
        await message;
        return true;
    } catch (error) {
        console.warn(`[Aviso] Não consegui avisar ${label}:`, error instanceof Error ? error.message : error);
        return false;
    }
}

function sendTo(guild: Guild, channelId: string, message: MessageCreateOptions) {
    const channel = guild.channels.cache.get(channelId);
    return channel?.isSendable() ? channel.send(message) : undefined;
}

export async function notifyInDm(guild: Guild, punishment: Punishment) {
    if (!punishment.notifyInDm) return false;
    const content = `**${escapeMarkdown(guild.name)}** · ${personText(punishment)}\nSe foi engano, fale com a moderação do servidor.`;
    return deliver('por mensagem privada', guild.client.users.send(punishment.discordUserId, { content }));
}

/** O chat da própria call: quem estava lá entende o que aconteceu. */
export async function notifyInCall(guild: Guild, punishment: Punishment) {
    if (!punishment.notifyInCall) return false;
    const { discordUserId, discordChannelId } = punishment;
    return deliver(
        'no chat da call',
        sendTo(guild, discordChannelId, {
            content: `<@${discordUserId}>, ${personText(punishment)}`,
            allowedMentions: { users: [discordUserId] },
        }),
    );
}

export async function notifyModeration(guild: Guild, punishment: Punishment, undone = false) {
    if (!punishment.logChannelId) return;

    const { discordUserId, discordUsername, offenseNumber, automatic, originalText } = punishment;
    const description = describe(punishment);
    const title = undone ? `Punição desfeita: ${description}` : description[0].toUpperCase() + description.slice(1);
    const details = [
        offenseNumber && `${offenseNumber}ª ocorrência`,
        automatic ? 'aplicada pelo Eldon' : 'escolhida no painel',
    ].filter(Boolean);
    const transcript = escapeMarkdown(originalText.slice(0, MAX_TRANSCRIPT)).replace(/\s*\n\s*/g, ' ');

    await deliver(
        'o canal da moderação',
        sendTo(guild, punishment.logChannelId, {
            content: [
                `**${title}** · ${escapeMarkdown(discordUsername)} (<@${discordUserId}>)`,
                `${details.join(' · ')}.${reasonOf(punishment)}`,
                `> ${transcript}`,
            ].join('\n'),
            // A fala transcrita pode conter "@everyone".
            allowedMentions: { parse: [] },
        }),
    );
}
