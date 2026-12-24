import { IsBoolean } from 'class-validator';

export class SetFalsePositiveDto {
  @IsBoolean()
  falsePositive: boolean;
}
