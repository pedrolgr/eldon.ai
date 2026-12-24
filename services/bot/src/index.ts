import { config } from 'dotenv';
import { entersState, getVoiceConnection, joinVoiceChannel, VoiceConnectionStatus } from '@discordjs/voice';
import { ChannelType, Client, Events, GatewayIntentBits, type Guild } from 'discord.js';
import {
    deactivateServers,
    getActiveServerIds,
    getServerSettings,
    registerServer,
    syncChannels,
    waitForBackend,
} from './backend.js';
import { recordVoice } from './voiceRecorder.js';

config({ path: new URL('../../../.env', import.meta.url), quiet: true });

const START_COMMAND = '!start';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
    ],
});

async function syncGuildChannels(guild: Guild) {
    const channels = await guild.channels.fetch();
    const voiceChannels = [...channels.values()]
        .filter((channel) => channel?.type === ChannelType.GuildVoice || channel?.type === ChannelType.GuildStageVoice)
        .map(({ id, name, type, position, parentId }) => ({ id, name, type, position, parentId }));

    await syncChannels(guild.id, guild.name, voiceChannels);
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

// Uma falha em um evento do Discord é registrada sem derrubar o bot.
function run(label: string, task: Promise<unknown>) {
    task.catch((error) => console.error(`[${label}]`, error));
}

client.once(Events.ClientReady, ({ user, guilds }) => {
    console.log(`Conectado como ${user.tag}`);
    run('Sync', deactivateRemovedGuilds());
    guilds.cache.forEach((guild) => run('Sync', syncGuildChannels(guild)));
});

client.on(Events.GuildCreate, (guild) => {
    run('GuildCreate', registerServer(guild.id, guild.name).then(() => syncGuildChannels(guild)));
});

client.on(Events.GuildDelete, (guild) => {
    // Indisponível significa queda do Discord, não remoção do bot.
    if (guild.available) run('GuildDelete', deactivateServers([guild.id]));
});

client.on(Events.ChannelCreate, (channel) => run('Sync', syncGuildChannels(channel.guild)));

client.on(Events.ChannelDelete, (channel) => {
    if (!channel.isDMBased()) run('Sync', syncGuildChannels(channel.guild));
});

client.on(Events.ChannelUpdate, (_previous, channel) => {
    if (!channel.isDMBased()) run('Sync', syncGuildChannels(channel.guild));
});

client.on(Events.MessageCreate, (message) => {
    if (message.author.bot || !message.inGuild()) return;
    if (message.content.trim().toLowerCase() !== START_COMMAND) return;

    const reply = joinConfiguredChannel(message.guild).catch((error) => {
        console.error('[Start]', error);
        return 'Não consegui entrar no canal configurado.';
    });
    run('Start', reply.then((text) => message.reply(text)));
});

await waitForBackend();
await client.login(process.env.DISCORD_TOKEN);
