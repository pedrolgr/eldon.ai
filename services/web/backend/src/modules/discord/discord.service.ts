import { BadGatewayException, Injectable } from '@nestjs/common';
import { DiscordGuild } from './types/discord-guild.type';

const MANAGE_GUILD = 0x20n;

@Injectable()
export class DiscordService {
  async findManagedServers(accessToken: string) {
    const response = await fetch('https://discord.com/api/users/@me/guilds', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      throw new BadGatewayException(
        `O Discord não devolveu os servidores (${response.status}).`,
      );
    }

    const guilds = (await response.json()) as DiscordGuild[];

    return guilds
      .filter(
        ({ owner, permissions }) =>
          owner || (BigInt(permissions) & MANAGE_GUILD) !== 0n,
      )
      .map(({ id, name, owner, icon }) => ({
        id,
        name,
        owner,
        icon_url: icon
          ? `https://cdn.discordapp.com/icons/${id}/${icon}.png?size=1024`
          : null,
      }));
  }
}
