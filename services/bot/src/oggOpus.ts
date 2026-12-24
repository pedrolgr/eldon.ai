// O Discord já entrega o áudio em pacotes Opus de 20ms. Aqui eles só são embalados
// em um arquivo Ogg (RFC 3533 / RFC 7845), sem decodificar nem recodificar nada.

const SAMPLES_PER_PACKET = 960; // 20ms a 48kHz
const PACKETS_PER_PAGE = 40; // um pacote ocupa no máximo 6 segmentos e a página aceita 255
const FIRST_PAGE = 2;
const LAST_PAGE = 4;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
    let crc = index << 24;
    for (let bit = 0; bit < 8; bit++) {
        crc = crc & 0x80000000 ? (crc << 1) ^ 0x04c11db7 : crc << 1;
    }
    return crc;
});

function crc32(data: Buffer): number {
    let crc = 0;
    for (const byte of data) {
        crc = (crc << 8) ^ CRC_TABLE[(crc >>> 24) ^ byte];
    }
    return crc >>> 0;
}

function createPage(packets: Buffer[], sequence: number, samples: number, flags = 0): Buffer {
    const segments = packets.flatMap((packet) => [
        ...Array<number>(Math.floor(packet.length / 255)).fill(255),
        packet.length % 255,
    ]);

    const header = Buffer.alloc(27);
    header.write('OggS', 0);
    header.writeUInt8(flags, 5);
    header.writeBigUInt64LE(BigInt(samples), 6);
    header.writeUInt32LE(1, 14); // id do stream
    header.writeUInt32LE(sequence, 18);
    header.writeUInt8(segments.length, 26);

    const page = Buffer.concat([header, Buffer.from(segments), ...packets]);
    page.writeUInt32LE(crc32(page), 22);
    return page;
}

function createOpusHead(): Buffer {
    const head = Buffer.alloc(19);
    head.write('OpusHead', 0);
    head.writeUInt8(1, 8); // versão
    head.writeUInt8(2, 9); // canais
    head.writeUInt32LE(48000, 12);
    return head;
}

function createOpusTags(): Buffer {
    const tags = Buffer.alloc(21);
    tags.write('OpusTags', 0);
    tags.writeUInt32LE(5, 8);
    tags.write('eldon', 12);
    return tags;
}

export function createOggOpus(packets: Buffer[]): Buffer {
    const pages = [
        createPage([createOpusHead()], 0, 0, FIRST_PAGE),
        createPage([createOpusTags()], 1, 0),
    ];

    for (let start = 0; start < packets.length; start += PACKETS_PER_PAGE) {
        const end = Math.min(start + PACKETS_PER_PAGE, packets.length);
        const flags = end === packets.length ? LAST_PAGE : 0;
        pages.push(createPage(packets.slice(start, end), pages.length, end * SAMPLES_PER_PACKET, flags));
    }

    return Buffer.concat(pages);
}
