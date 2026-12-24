import { Controller, Get, Query, Redirect } from '@nestjs/common';
import { PUNISHMENT_PERMISSIONS } from '../server/permissions';

// Ver Canais, Enviar Mensagens, Ver Histórico de Mensagens e Conectar,
// mais o que cada punição exige.
const BOT_PERMISSIONS = String(
  (1n << 10n) |
    (1n << 11n) |
    (1n << 16n) |
    (1n << 20n) |
    PUNISHMENT_PERMISSIONS,
);

@Controller('discord')
export class DiscordController {
  @Get('invite')
  @Redirect()
  invite(@Query('serverId') serverId?: string) {
    const params = new URLSearchParams({
      client_id: process.env.CLIENT_ID as string,
      scope: 'bot applications.commands',
      permissions: BOT_PERMISSIONS,
      ...(serverId && { guild_id: serverId }),
    });
    return { url: `https://discord.com/oauth2/authorize?${params}` };
  }
}
