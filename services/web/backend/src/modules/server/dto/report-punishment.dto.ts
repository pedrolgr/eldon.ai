import { PunishmentFailure, PunishmentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsIn, IsOptional } from 'class-validator';

export class ReportPunishmentDto {
  @IsIn(['APPLIED', 'FAILED', 'REVERTING', 'REVERTED', 'EXPIRED'])
  status: PunishmentStatus;

  @IsOptional()
  @IsEnum(PunishmentFailure)
  failure?: PunishmentFailure;

  /** Quando aconteceu, no relógio do bot. */
  @Type(() => Date)
  @IsDate()
  at: Date;
}
