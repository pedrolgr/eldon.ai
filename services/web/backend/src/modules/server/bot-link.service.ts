import { Injectable, MessageEvent } from '@nestjs/common';
import {
  catchError,
  defer,
  filter,
  firstValueFrom,
  interval,
  map,
  merge,
  mergeAll,
  Observable,
  of,
  Subject,
  timeout,
} from 'rxjs';
import type { PunishmentAction, PunishmentStatus } from '@prisma/client';
import type { Step } from './rules';

const PING_MS = 30_000;
const ANSWER_TIMEOUT_MS = 8_000;

/** Tudo o que o bot precisa para aplicar, agendar ou desfazer uma punição. */
export interface PunishmentCommand {
  id: string;
  status: PunishmentStatus;
  action: PunishmentAction;
  durationSeconds: number | null;
  expiresAt: Date | null;
  automatic: boolean;
  discordServerId: string;
  discordUserId: string;
  discordUsername: string;
  discordChannelId: string;
  originalText: string;
  reason: string | null;
  offenseNumber: number | null;
  nextStep: Step | null;
  notifyInCall: boolean;
  notifyInDm: boolean;
  logChannelId: string | null;
}

/** Conexão aberta pelo bot: a API avisa na hora, sem o bot ficar perguntando. */
@Injectable()
export class BotLink {
  private readonly commands = new Subject<PunishmentCommand>();
  private readonly answers = new Subject<string>();

  get isConnected() {
    return this.commands.observed;
  }

  /** O que chega durante a leitura dos pendentes não se perde: `commands` vem primeiro. */
  connect(
    findOpen: () => Promise<PunishmentCommand[]>,
  ): Observable<MessageEvent> {
    return merge(
      this.commands,
      defer(findOpen).pipe(mergeAll()),
      // Mantém a conexão viva quando não há punições.
      interval(PING_MS).pipe(map(() => null)),
    ).pipe(
      map((command) =>
        command
          ? { type: 'punishment', data: command }
          : { type: 'ping', data: 'ping' },
      ),
    );
  }

  send(command: PunishmentCommand) {
    this.commands.next(command);
  }

  /** Envia e espera o bot responder; se ele demorar, segue sem a resposta. */
  async sendAndWait(command: PunishmentCommand) {
    const answer = firstValueFrom(
      this.answers.pipe(
        filter((id) => id === command.id),
        timeout(ANSWER_TIMEOUT_MS),
        catchError(() => of(null)),
      ),
    );
    this.send(command);
    await answer;
  }

  answered(id: string) {
    this.answers.next(id);
  }
}
