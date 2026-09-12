import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';

export class DateRangeQueryDto {
  @ApiPropertyOptional({ description: 'Defaults to 30 days ago' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: 'Defaults to now' })
  @IsOptional()
  @IsDateString()
  to?: string;

  resolvedFrom(): Date {
    return this.from ? new Date(this.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  }

  resolvedTo(): Date {
    return this.to ? new Date(this.to) : new Date();
  }
}
