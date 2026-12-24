import { config } from 'dotenv';
import { entersState, getVoiceConnection, joinVoiceChannel, VoiceConnectionStatus } from '@discordjs/voice';
import {
    ChannelType,
    Client,
    Events,
    GatewayIntentBits,
    InteractionContextType,
    PermissionFlagsBits,
    SlashCommandBuilder,
    type Guild,
    type GuildBasedChannel,
} from 'discord.js';
import {
    deactivateServers,
    getActiveServerIds,
    getServerSettings,
    listenPunishments,
    registerServer,
    reportPunishment,
    syncServer,
    waitForBackend,
} from './backend.js';
import { createPunisher } from './punisher.js';
import { recordVoice } from './voiceRecorder.js';

config({ path: new URL('../../../.env', import.meta.url), quiet: true });

const START_COMMAND = '!start';

const ELDON_COMMAND = new SlashCommandBuilder()
    .setName('eldon')
    .setDescription('Controla o Eldon neste servidor')
    .setContexts(InteractionContextType.Guild)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((command) =>
        command.setName('entrar').setDescription('Entra no canal de voz escolhido no painel'),
    )
    .addSubcommand((command) => command.setName('sair').setDescription('Sai do canal de voz'));

/** Arrastar um cargo ou canal gera vários eventos seguidos. */
const SYNC_DELAY_MS = 1000;

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
    ],
});

const punisher = createPunisher(client, reportPunishment);

/** Canais de voz e os canais de texto em que o Eldon consegue publicar avisos. */
function isUsefulChannel(channel: GuildBasedChannel) {
    if (channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice) return true;

    const me = channel.guild.members.me;
    return (
        channel.type === ChannelType.GuildText &&
        !!me &&
        channel.permissionsFor(me).has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])
    );
}

async function syncGuild(guild: Guild) {
    const channels = await guild.channels.fetch();
    // Fora @everyone e os cargos que pertencem a bots.
    const roles = guild.roles.cache
        .filter((role) => role.id !== guild.id && !role.tags?.botId)
        .sort((a, b) => b.comparePositionTo(a));

    await syncServer({
        discordServerId: guild.id,
        name: guild.name,
        channels: [...channels.values()]
            .filter((channel) => channel !== null)
            .filter(isUsefulChannel)
            .map(({ id, name, type, position, parentId }) => ({ id, name, type, position, parentId })),
        roles: roles.map(({ id, name }) => ({ id, name })),
        botPermissions: String(guild.members.me?.permissions.bitfield ?? 0n),
    });
}

const pendingSyncs = new Map<string, NodeJS.Timeout>();

function syncSoon(guild: Guild) {
    clearTimeout(pendingSyncs.get(guild.id));
    pendingSyncs.set(
        guild.id,
        setTimeout(() => {
            pendingSyncs.delete(guild.id);
            run('Sync', syncGuild(guild));
        }, SYNC_DELAY_MS),
    );
}

async function deactivateRemovedGuilds() {
    const activeIds = await getActiveServerIds();
    const removedIds = activeIds.filter((id) => !client.guilds.cache.has(id));

    if (removedIds.length > 0) await deactivateServers(removedIds);
}

async function joinConfiguredChannel(guild: Guild): Promise<string> {
    const settings = await getServerSettings(guild.id);
    if (!settings?.discordChannelId) {
        return 'Nenhum canal foi configurado para este servidor ainda.';
    }

    const channel = await guild.channels.fetch(settings.discordChannelId).catch(() => null);
    if (!channel?.isVoiceBased()) {
        return 'O canal configurado não existe mais ou não é um canal de voz.';
    }

    const current = getVoiceConnection(guild.id);
    if (current?.joinConfig.channelId === channel.id && current.state.status === VoiceConnectionStatus.Ready) {
        return `Já estou conectado ao canal de voz ${channel.name}.`;
    }
    current?.destroy();

    const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator,
        selfDeaf: false,
    });

    try {
        await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
    } catch {
        if (connection.state.status !== VoiceConnectionStatus.Destroyed) connection.destroy();
        return 'Não consegui conectar ao canal de voz configurado.';
    }

    recordVoice(connection, guild);
    return `Entrei no canal de voz ${channel.name}.`;
}

function leaveChannel(guild: Guild): string {
    const connection = getVoiceConnection(guild.id);
    if (!connection) return 'Não estou em nenhum canal de voz.';

    connection.destroy();
    return 'Saí do canal de voz.';
}

const joinOrExplain = (guild: Guild) =>
    joinConfiguredChannel(guild).catch((error) => {
        console.error('[Entrar]', error);
        return 'Não consegui entrar no canal configurado.';
    });

// Uma falha em um evento do Discord é registrada sem derrubar o bot.
function run(label: string, task: Promise<unknown>) {
    task.catch((error) => console.error(`[${label}]`, error));
}

client.once(Events.ClientReady, ({ user, guilds, application }) => {
    console.log(`Conectado como ${user.tag}`);
    run('Comandos', application.commands.set([ELDON_COMMAND]));
    run('Sync', deactivateRemovedGuilds());
    guilds.cache.forEach((guild) => run('Sync', syncGuild(guild)));
    run('Punição', listenPunishments(punisher.handle));
});

client.on(Events.GuildCreate, (guild) => {
    run('GuildCreate', registerServer(guild.id, guild.name).then(() => syncGuild(guild)));
});

client.on(Events.GuildDelete, (guild) => {
    // Indisponível significa queda do Discord, não remoção do bot.
    if (guild.available) run('GuildDelete', deactivateServers([guild.id]));
});

client.on(Events.ChannelCreate, (channel) => syncSoon(channel.guild));

client.on(Events.ChannelDelete, (channel) => {
    if (!channel.isDMBased()) syncSoon(channel.guild);
});

client.on(Events.ChannelUpdate, (_previous, channel) => {
    if (!channel.isDMBased()) syncSoon(channel.guild);
});

client.on(Events.GuildRoleCreate, (role) => syncSoon(role.guild));
client.on(Events.GuildRoleUpdate, (_previous, role) => syncSoon(role.guild));
client.on(Events.GuildRoleDelete, (role) => syncSoon(role.guild));

client.on(Events.GuildMemberUpdate, (_previous, member) => {
    // O Eldon ganhou ou perdeu um cargo, e com ele o que pode fazer.
    if (member.id === client.user?.id) syncSoon(member.guild);
});

client.on(Events.VoiceStateUpdate, (_previous, { guild, id, channelId }) => {
    if (channelId) punisher.handleVoiceReturn(guild.id, id);
});

client.on(Events.InteractionCreate, (interaction) => {
    if (!interaction.isChatInputCommand() || !interaction.inCachedGuild()) return;
    if (interaction.commandName !== ELDON_COMMAND.name) return;

    const { guild, options } = interaction;
    // Entrar em uma call pode passar dos 3 segundos que o Discord espera por uma resposta.
    const answer = async () => {
        await interaction.deferReply();
        const text = options.getSubcommand() === 'entrar' ? await joinOrExplain(guild) : leaveChannel(guild);
        await interaction.editReply(text);
    };
    run('Comandos', answer());
});

client.on(Events.MessageCreate, (message) => {
    if (message.author.bot || !message.inGuild()) return;
    if (message.content.trim().toLowerCase() !== START_COMMAND) return;

    run('Start', joinOrExplain(message.guild).then((text) => message.reply(text)));
});

await waitForBackend();
await client.login(process.env.DISCORD_TOKEN);
