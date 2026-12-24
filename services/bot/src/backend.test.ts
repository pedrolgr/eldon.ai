import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mock, test } from 'node:test';
import { listenPunishments, reportPunishment } from './backend.js';

mock.method(console, 'warn', () => {});

test('recebe punições pela conexão aberta, inclusive cortadas ao meio, e reconecta', async (t) => {
    let connections = 0;
    const server = createServer(async (_request, response) => {
        connections++;
        response.writeHead(200, { 'Content-Type': 'text/event-stream' });
        response.write('event: ping\nid: 1\ndata: ping\n\nevent: punishment\nid: 2\nda');
        await new Promise((resolve) => setTimeout(resolve, 20));
        response.end(`ta: {"id":"p${connections}","originalText":"não\\n\\nassim"}\n\n`);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    process.env.API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    t.after(() => server.close());

    const received: { id: string; originalText: string }[] = [];
    await new Promise<void>((resolve) => {
        void listenPunishments((punishment) => {
            received.push(punishment);
            if (received.length === 2) resolve();
        });
    });
    assert.deepEqual(
        received.map(({ id, originalText }) => [id, originalText]),
        [
            ['p1', 'não\n\nassim'],
            ['p2', 'não\n\nassim'],
        ],
    );
});

test('insiste no relato enquanto a API está fora do ar, mas não quando ela recusa', async (t) => {
    let attempts = 0;
    const fetchMock = mock.method(globalThis, 'fetch', async () => {
        if (++attempts === 1) throw new TypeError('fetch failed');
        return new Response('{}');
    });
    t.after(() => fetchMock.mock.restore());

    await reportPunishment('p1', { status: 'APPLIED', at: new Date() });
    assert.equal(attempts, 2);

    fetchMock.mock.mockImplementation(async () => {
        attempts++;
        return new Response('não encontrada', { status: 404 });
    });
    await assert.rejects(reportPunishment('p1', { status: 'APPLIED', at: new Date() }));
    assert.equal(attempts, 3);
});
