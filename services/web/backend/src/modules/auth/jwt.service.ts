import { Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';

export const SESSION_COOKIE = 'jwt_token';

@Injectable()
export class JWTService {
  sign(accessToken: string, expiresIn: number): string {
    return jwt.sign(
      { access_token: accessToken },
      process.env.JWT_SECRET as string,
      { expiresIn },
    );
  }

  /** Devolve o access token do Discord, ou null se o JWT for inválido. */
  verify(token?: string): string | null {
    if (!token) return null;

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET as string);
      return (payload as { access_token: string }).access_token;
    } catch {
      return null;
    }
  }
}
