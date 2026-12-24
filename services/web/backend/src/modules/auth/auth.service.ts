import { Injectable } from '@nestjs/common';

interface DiscordOAuthResponse {
  access_token: string;
  expires_in: number;
}

@Injectable()
export class AuthService {
  async exchangeCode(code: string): Promise<DiscordOAuthResponse> {
    const response = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: process.env.CLIENT_ID as string,
        client_secret: process.env.CLIENT_SECRET as string,
        code,
        grant_type: 'authorization_code',
        redirect_uri: process.env.REDIRECT_URI as string,
      }),
    });

    if (!response.ok) {
      throw new Error(`Discord OAuth falhou (${response.status})`);
    }

    return (await response.json()) as DiscordOAuthResponse;
  }
}
