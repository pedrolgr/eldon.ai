import { ModerationMode, OffenseCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsString,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { MAX_STEPS } from '../rules';
import { StepDto } from './step.dto';

const isNotNull = (_: object, value: unknown) => value !== null;

export class UpdateRulesDto {
  @IsEnum(ModerationMode)
  mode: ModerationMode;

  @IsArray()
  @ArrayMaxSize(MAX_STEPS)
  @ValidateNested({ each: true })
  @Type(() => StepDto)
  steps: StepDto[];

  @IsArray()
  @ArrayUnique()
  @IsEnum(OffenseCategory, { each: true })
  categories: OffenseCategory[];

  @IsArray()
  @IsString({ each: true })
  exemptRoleIds: string[];

  @ValidateIf(isNotNull)
  @IsInt()
  @Min(1)
  @Max(365)
  resetAfterDays: number | null;

  @IsBoolean()
  notifyInCall: boolean;

  @IsBoolean()
  notifyInDm: boolean;

  @ValidateIf(isNotNull)
  @IsString()
  logChannelId: string | null;
}
