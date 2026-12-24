import { Injectable } from '@nestjs/common';

interface DiscordOAuthResponse {
  access_token: string;
  expires_in: number;
}

const redirectUri = () => `${process.env.API_URL}/api/auth/discord/redirect`;

@Injectable()
export class AuthService {
  loginUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: process.env.CLIENT_ID as string,
      redirect_uri: redirectUri(),
      response_type: 'code',
      scope: 'guilds',
      state,
    });
    return `https://discord.com/oauth2/authorize?${params}`;
  }

  async exchangeCode(code: string): Promise<DiscordOAuthResponse> {
    const response = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: process.env.CLIENT_ID as string,
        client_secret: process.env.CLIENT_SECRET as string,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri(),
      }),
    });

    if (!response.ok) {
      throw new Error(`Discord OAuth falhou (${response.status})`);
    }

    return (await response.json()) as DiscordOAuthResponse;
  }
}
