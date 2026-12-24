import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOggOpus } from './oggOpus.js';

function readPages(file: Buffer) {
    const pages = [];
    for (let offset = 0; offset < file.length;) {
        assert.equal(file.toString('latin1', offset, offset + 4), 'OggS');
        const segments = file.subarray(offset + 27, offset + 27 + file[offset + 26]);
        const bodyLength = segments.reduce((sum, size) => sum + size, 0);
        pages.push({ flags: file[offset + 5], samples: Number(file.readBigUInt64LE(offset + 6)), segments: [...segments] });
        offset += 27 + segments.length + bodyLength;
    }
    return pages;
}

test('divide os pacotes em páginas e marca o fim', () => {
    const pages = readPages(createOggOpus(Array(100).fill(Buffer.alloc(160))));

    assert.deepEqual(pages.map((page) => page.flags), [2, 0, 0, 0, 4]);
    assert.deepEqual(pages.map((page) => page.samples), [0, 0, 40 * 960, 80 * 960, 100 * 960]);
});

test('delimita pacotes múltiplos de 255 e do tamanho máximo', () => {
    const pages = readPages(createOggOpus([Buffer.alloc(255), Buffer.alloc(10)]));
    assert.deepEqual(pages[2].segments, [255, 0, 10]);

    const largest = readPages(createOggOpus(Array(40).fill(Buffer.alloc(1275))));
    assert.equal(largest[2].segments.length, 240);
});
