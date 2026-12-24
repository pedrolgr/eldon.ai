import { Controller, Get, Query, Redirect } from '@nestjs/common';

// Ver Canais, Enviar Mensagens, Ver Histórico de Mensagens e Conectar.
const BOT_PERMISSIONS = String(
  (1n << 10n) | (1n << 11n) | (1n << 16n) | (1n << 20n),
);

@Controller('discord')
export class DiscordController {
  @Get('invite')
  @Redirect()
  invite(@Query('serverId') serverId?: string) {
    const params = new URLSearchParams({
      client_id: process.env.CLIENT_ID as string,
      scope: 'bot',
      permissions: BOT_PERMISSIONS,
      ...(serverId && { guild_id: serverId }),
    });
    return { url: `https://discord.com/oauth2/authorize?${params}` };
  }
}
