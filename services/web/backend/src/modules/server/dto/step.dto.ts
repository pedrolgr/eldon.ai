import { PunishmentAction } from '@prisma/client';
import { IsEnum, IsInt, IsOptional } from 'class-validator';

export class StepDto {
  @IsEnum(PunishmentAction)
  action: PunishmentAction;

  @IsOptional()
  @IsInt()
  durationSeconds?: number | null;
}
