import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { VoiceReceiver, type VoiceConnection } from '@discordjs/voice';
import type { Guild } from 'discord.js';
import { recordVoice } from './voiceRecorder.js';

process.env.GUILD_JOIN_POST_URL = 'http://backend.test';
mock.method(console, 'log', () => {});

const SILENCE = Buffer.from([0xf8, 0xff, 0xfe]);
const VOICE = Buffer.alloc(100, 1);

const guild = {
    id: 'guild',
    ownerId: 'dono',
    members: {
        fetch: async () => ({
            id: 'user',
            displayName: 'Ana',
            user: { bot: false },
            roles: { cache: new Map([['cargo', {}]]) },
            permissions: { has: () => false },
        }),
    },
} as unknown as Guild;

let receiver: VoiceReceiver;
let durations: number[];

beforeEach(() => {
    durations = [];
    mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
        const audio = Buffer.from(await ((init.body as FormData).get('audio') as Blob).arrayBuffer());
        durations.push(Number(audio.readBigUInt64LE(audio.lastIndexOf('OggS') + 6)) / 48000);
        return new Response(JSON.stringify({ transcription: 'oi', category: null, reason: null }));
    });

    const connection = { joinConfig: { channelId: 'channel' } } as VoiceConnection;
    receiver = new VoiceReceiver(connection);
    Object.assign(connection, { receiver });
    recordVoice(connection, guild);
});

// Mesma ordem da biblioteca: marca quem fala e depois entrega o pacote.
function receive(packet: Buffer, count = 1) {
    for (let i = 0; i < count; i++) {
        receiver.speaking.onPacket('user');
        receiver.subscriptions.get('user')?.push(packet);
    }
}

async function receiveSilence() {
    for (let i = 0; i < 5; i++) {
        await sleep(20);
        receive(SILENCE);
    }
}

test('envia a fala após o silêncio e ignora ruídos curtos', async () => {
    receive(VOICE, 50);
    await sleep(250);
    receive(VOICE, 10);
    await sleep(250);

    assert.deepEqual(durations, [1]);
});

test('divide falas longas em trechos de 9 segundos', async () => {
    receive(VOICE, 460);
    await sleep(250);

    assert.deepEqual(durations, [9, 0.2]);
});

test('não perde a fala retomada logo após o silêncio', async () => {
    receive(VOICE, 50);
    await receiveSilence();
    await sleep(40);
    receive(VOICE, 100);
    await sleep(250);

    assert.equal(durations.length, 2);
    assert.ok(durations[1] >= 2);
});
