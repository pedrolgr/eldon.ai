import {
  BadGatewayException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

const MANAGE_GUILD = 0x20n;
const ADMINISTRATOR = 0x8n;
const CACHE_MS = 60_000;

interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

export interface ManagedServer {
  id: string;
  name: string;
  owner: boolean;
  icon_url: string | null;
  /** Permissões da pessoa logada; o dono sempre aparece como administrador. */
  permissions: string;
}

@Injectable()
export class DiscordService {
  private readonly cache = new Map<string, Promise<ManagedServer[]>>();

  /** Servidores que a pessoa logada gerencia. O cache evita o limite do Discord. */
  findManagedServers(accessToken: string): Promise<ManagedServer[]> {
    const cached = this.cache.get(accessToken);
    if (cached) return cached;

    const servers = this.fetchManagedServers(accessToken);
    const forget = () => this.cache.delete(accessToken);

    this.cache.set(accessToken, servers);
    setTimeout(forget, CACHE_MS).unref();
    servers.catch(forget);

    return servers;
  }

  private async fetchManagedServers(accessToken: string) {
    const response = await fetch('https://discord.com/api/users/@me/guilds', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (response.status === 401) {
      throw new UnauthorizedException('Sessão do Discord expirada.');
    }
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
      .map(({ id, name, owner, icon, permissions }) => ({
        id,
        name,
        owner,
        icon_url: icon
          ? `https://cdn.discordapp.com/icons/${id}/${icon}.png?size=1024`
          : null,
        permissions: owner ? String(ADMINISTRATOR) : permissions,
      }));
  }
}
