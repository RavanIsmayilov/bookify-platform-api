import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Min } from 'class-validator';

export class StaffServiceAssignmentDto {
  @ApiProperty()
  @IsUUID()
  serviceId: string;

  @ApiPropertyOptional({ description: 'Override the service default price for this staff member' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  priceOverride?: number;

  @ApiPropertyOptional({
    description: 'Override the service default duration for this staff member',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  durationOverrideMinutes?: number;
}
