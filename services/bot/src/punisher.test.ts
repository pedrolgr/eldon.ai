import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { DiscordAPIError, RESTJSONErrorCodes, type Client } from 'discord.js';
import type { Punishment, PunishmentReport } from './backend.js';
import { createPunisher } from './punisher.js';

mock.method(console, 'log', () => {});
mock.method(console, 'warn', () => {});
mock.method(console, 'error', () => {});
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2027-01-01T12:00:00Z') });

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

function discordError(code: number) {
    return new DiscordAPIError({ code, message: 'erro' }, code, 400, 'PATCH', 'http://discord.test', {});
}

/** Servidor de mentira que guarda o estado como o Discord guardaria. */
let world: ReturnType<typeof createWorld>;
let reports: (PunishmentReport & { id: string })[];
let punisher: ReturnType<typeof createPunisher>;

function createWorld() {
    const state = {
        inServer: true,
        channelId: 'call' as string | null,
        muted: false,
        timeoutUntil: 0,
        banned: false,
        manageable: true,
        hasPermission: true,
        dmOpen: true,
        error: null as Error | null,
        messages: [] as string[],
        calls: [] as string[],
    };
    const act = (name: string, change: () => void) => async () => {
        if (state.error) throw state.error;
        state.calls.push(name);
        change();
    };
    const member = {
        get manageable() {
            return state.manageable;
        },
        get moderatable() {
            return state.manageable;
        },
        get communicationDisabledUntilTimestamp() {
            return state.timeoutUntil || null;
        },
        voice: {
            get channelId() {
                return state.channelId;
            },
            get serverMute() {
                return state.muted;
            },
            setMute: (muted: boolean) => act(muted ? 'mute' : 'unmute', () => (state.muted = muted))(),
            disconnect: act('disconnect', () => (state.channelId = null)),
        },
        timeout: (ms: number | null) =>
            act(ms ? 'timeout' : 'untimeout', () => (state.timeoutUntil = ms ? Date.now() + ms : 0))(),
        kick: act('kick', () => (state.inServer = false)),
    };
    const channel = (place: string) => ({
        isSendable: () => true,
        send: async ({ content }: { content: string }) => void state.messages.push(`${place}: ${content}`),
    });
    const guild = {
        id: 'guild',
        name: 'Taverna',
        channels: { cache: new Map([['call', channel('call')], ['mod', channel('mod')]]) },
        members: {
            me: { permissions: { has: () => state.hasPermission } },
            fetch: async () => {
                if (!state.inServer) throw discordError(RESTJSONErrorCodes.UnknownMember);
                return member;
            },
        },
        bans: {
            fetch: async () => {
                if (!state.banned) throw discordError(RESTJSONErrorCodes.UnknownBan);
            },
            create: act('ban', () => Object.assign(state, { banned: true, inServer: false })),
            remove: act('unban', () => (state.banned = false)),
        },
        client: {
            users: {
                send: async (_id: string, { content }: { content: string }) => {
                    if (!state.dmOpen) throw discordError(RESTJSONErrorCodes.CannotSendMessagesToThisUser);
                    state.messages.push(`dm: ${content}`);
                },
            },
        },
    };
    return { state, client: { guilds: { cache: new Map([['guild', guild]]) } } as unknown as Client };
}

const punishment = (fields: Partial<Punishment>): Punishment => ({
    id: 'p1',
    status: 'PENDING',
    action: 'VOICE_MUTE',
    durationSeconds: 600,
    expiresAt: null,
    automatic: true,
    discordServerId: 'guild',
    discordUserId: 'user',
    discordUsername: 'Ana',
    discordChannelId: 'call',
    originalText: 'fala',
    reason: 'Insulto direto.',
    offenseNumber: 1,
    nextStep: null,
    notifyInCall: false,
    notifyInDm: false,
    logChannelId: null,
    ...fields,
});

// Só o setTimeout é simulado; o setImmediate deixa as promessas andarem.
async function settle() {
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
}

async function handle(fields: Partial<Punishment> = {}) {
    punisher.handle(punishment(fields));
    await settle();
}

async function pass(ms: number) {
    mock.timers.tick(ms);
    await settle();
}

const summary = () => reports.map(({ id, status, failure }) => [id, status, failure].filter(Boolean).join(' '));

function start() {
    punisher = createPunisher(world.client, async (id, report) => reports.push({ id, ...report }));
}

beforeEach(() => {
    mock.timers.reset();
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2027-01-01T12:00:00Z') });
    world = createWorld();
    reports = [];
    start();
});

test('silencia e libera a voz na hora exata, com um único timer', async () => {
    await handle();
    assert.equal(world.state.muted, true);

    await pass(10 * MINUTE - 1);
    assert.equal(world.state.muted, true);

    await pass(1);
    assert.equal(world.state.muted, false);
    assert.deepEqual(summary(), ['p1 APPLIED', 'p1 EXPIRED']);
    assert.equal(reports[1].at.getTime() - reports[0].at.getTime(), 10 * MINUTE);
});

test('quem saiu da call silenciado é liberado quando volta', async () => {
    await handle();
    world.state.channelId = null;
    await pass(10 * MINUTE);
    assert.deepEqual(summary(), ['p1 APPLIED']);

    world.state.channelId = 'call';
    punisher.handleVoiceReturn('guild', 'user');
    await settle();
    assert.equal(world.state.muted, false);
    assert.deepEqual(summary(), ['p1 APPLIED', 'p1 EXPIRED']);
});

test('voltar para a call antes da hora não libera a voz', async () => {
    await handle();
    punisher.handleVoiceReturn('guild', 'user');
    await settle();
    assert.equal(world.state.muted, true);
});

test('depois de reiniciar, retoma os prazos e encerra os vencidos', async () => {
    world.state.muted = true;
    await handle({ status: 'APPLIED', expiresAt: new Date(Date.now() + MINUTE).toISOString() });
    assert.equal(world.state.muted, true);
    await pass(MINUTE);
    assert.equal(world.state.muted, false);

    world.state.banned = true;
    await handle({
        id: 'p2',
        action: 'TEMP_BAN',
        status: 'APPLIED',
        expiresAt: new Date(Date.now() - DAY).toISOString(),
    });
    await pass(0);
    assert.equal(world.state.banned, false);
    assert.deepEqual(summary(), ['p1 EXPIRED', 'p2 EXPIRED']);
});

test('receber a mesma punição de novo ao reconectar não aplica duas vezes', async () => {
    await handle();
    await handle();
    await handle({ status: 'APPLIED', expiresAt: new Date(Date.now() + 10 * MINUTE).toISOString() });
    await pass(10 * MINUTE);
    assert.deepEqual(world.state.calls, ['mute', 'unmute']);
});

test('um silêncio novo substitui o prazo do anterior', async () => {
    await handle();
    await pass(5 * MINUTE);
    await handle({ id: 'p2', durationSeconds: 3600 });

    await pass(5 * MINUTE);
    assert.equal(world.state.muted, true);
    await pass(55 * MINUTE);
    assert.equal(world.state.muted, false);
    assert.deepEqual(summary(), ['p1 APPLIED', 'p2 APPLIED', 'p2 EXPIRED']);
});

test('não assume o silêncio dado por outra pessoa', async () => {
    world.state.muted = true;
    await handle();
    assert.deepEqual(summary(), ['p1 FAILED ALREADY_PUNISHED']);
    await pass(DAY);
    assert.equal(world.state.muted, true);
});

test('expulsão por tempo bane e depois desbane, mesmo além do limite do setTimeout', async () => {
    await handle({ action: 'TEMP_BAN', durationSeconds: (60 * DAY) / 1000 });
    assert.equal(world.state.banned, true);

    for (let day = 0; day < 59; day++) await pass(DAY);
    assert.equal(world.state.banned, true);
    await pass(DAY);
    assert.equal(world.state.banned, false);
    assert.deepEqual(world.state.calls, ['ban', 'unban']);
});

test('o banimento definitivo cancela o fim da expulsão por tempo', async () => {
    await handle({ action: 'TEMP_BAN' });
    await handle({ id: 'p2', action: 'BAN', durationSeconds: null });
    await pass(DAY);
    assert.equal(world.state.banned, true);

    await handle({ id: 'p2', action: 'BAN', durationSeconds: null, status: 'REVERTING' });
    assert.equal(world.state.banned, false);
    assert.equal(summary().at(-1), 'p2 REVERTED');
});

test('desfazer o silêncio libera a voz e cancela o timer', async () => {
    await handle();
    await handle({ status: 'REVERTING' });
    assert.equal(world.state.muted, false);
    await pass(DAY);
    assert.deepEqual(summary(), ['p1 APPLIED', 'p1 REVERTED']);
});

test('desfazer com a pessoa fora da call espera ela voltar', async () => {
    await handle();
    world.state.channelId = null;
    await handle({ status: 'REVERTING' });
    assert.deepEqual(summary(), ['p1 APPLIED', 'p1 REVERTING']);

    world.state.channelId = 'call';
    punisher.handleVoiceReturn('guild', 'user');
    await settle();
    assert.equal(world.state.muted, false);
    assert.equal(summary().at(-1), 'p1 REVERTED');
});

test('se o Discord recusar o fim do silêncio, tenta de novo', async () => {
    await handle();
    world.state.error = discordError(RESTJSONErrorCodes.MissingPermissions);
    await pass(10 * MINUTE);
    assert.equal(summary().at(-1), 'p1 APPLIED MISSING_PERMISSION');

    world.state.error = null;
    await pass(5 * MINUTE);
    assert.equal(world.state.muted, false);
    assert.equal(summary().at(-1), 'p1 EXPIRED');
});

test('o castigo tira a pessoa da call e o Discord encerra sozinho', async () => {
    await handle({ action: 'TIMEOUT' });
    await pass(DAY);
    assert.deepEqual(world.state.calls, ['timeout', 'disconnect']);
    assert.deepEqual(summary(), ['p1 APPLIED']);
});

test('explica por que uma punição não aconteceu', async () => {
    const failures: [Partial<typeof world.state>, Partial<Punishment>, string][] = [
        [{ inServer: false }, { action: 'KICK' }, 'NOT_IN_SERVER'],
        [{ channelId: null }, { action: 'VOICE_MUTE' }, 'NOT_IN_VOICE'],
        [{ channelId: null }, { action: 'VOICE_DISCONNECT' }, 'NOT_IN_VOICE'],
        [{ hasPermission: false }, { action: 'TIMEOUT' }, 'MISSING_PERMISSION'],
        [{ manageable: false }, { action: 'KICK' }, 'ROLE_TOO_HIGH'],
        [{ manageable: false }, { action: 'BAN' }, 'ROLE_TOO_HIGH'],
        [{ banned: true }, { action: 'BAN' }, 'ALREADY_PUNISHED'],
        [{ timeoutUntil: Date.now() + DAY }, { action: 'TIMEOUT' }, 'ALREADY_PUNISHED'],
        [{ dmOpen: false }, { action: 'ALERT', notifyInDm: true }, 'NOT_DELIVERED'],
        [{}, { discordServerId: 'outro' }, 'NOT_IN_SERVER'],
    ];
    for (const [state, fields, failure] of failures) {
        world = createWorld();
        Object.assign(world.state, state);
        reports = [];
        start();
        await handle({ notifyInDm: true, ...fields });
        assert.deepEqual(summary(), [`p1 FAILED ${failure}`], `${fields.action ?? 'outro servidor'}`);
        assert.deepEqual(world.state.messages, [], 'não avisa uma punição que não aconteceu');
    }
});

test('bane quem já saiu do servidor', async () => {
    world.state.inServer = false;
    await handle({ action: 'BAN', durationSeconds: null });
    assert.equal(world.state.banned, true);
    assert.deepEqual(summary(), ['p1 APPLIED']);
});

test('avisa na call, no privado e na moderação', async () => {
    const everywhere = { notifyInCall: true, notifyInDm: true, logChannelId: 'mod' };
    await handle({ ...everywhere, action: 'ALERT', nextStep: { action: 'VOICE_MUTE', durationSeconds: 5400 } });
    assert.deepEqual(world.state.messages, [
        'call: <@user>, cuidado com o que você fala na call. Motivo: Insulto direto. Na próxima: silêncio na call por 1 hora e 30 minutos.',
        'dm: **Taverna** · cuidado com o que você fala na call. Motivo: Insulto direto. Na próxima: silêncio na call por 1 hora e 30 minutos.\nSe foi engano, fale com a moderação do servidor.',
        'mod: **Alerta** · Ana (<@user>)\n1ª ocorrência · aplicada pelo Eldon. Motivo: Insulto direto.\n> fala',
    ]);

    world.state.messages = [];
    await handle({ ...everywhere, id: 'p2', action: 'KICK', automatic: false, offenseNumber: null });
    assert.deepEqual(
        world.state.messages.map((message) => message.split('\n')[0]),
        [
            'dm: **Taverna** · punição: expulsão do servidor. Motivo: Insulto direto.',
            'call: <@user>, punição: expulsão do servidor. Motivo: Insulto direto.',
            'mod: **Expulsão do servidor** · Ana (<@user>)',
        ],
    );
});
