import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterOrganizationDto {
  @ApiProperty({ example: 'Acme Clinic' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  organizationName: string;

  @ApiProperty({ example: 'acme-clinic', description: 'URL-friendly unique identifier' })
  @IsString()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase, alphanumeric, and hyphen-separated',
  })
  @MinLength(2)
  @MaxLength(60)
  slug: string;

  @ApiProperty({ example: 'Europe/Berlin' })
  @IsString()
  timezone: string;

  @ApiProperty({ example: 'EUR' })
  @IsString()
  @MinLength(3)
  @MaxLength(3)
  currency: string;

  @ApiProperty({ example: 'Jane' })
  @IsString()
  @MaxLength(60)
  ownerFirstName: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  @MaxLength(60)
  ownerLastName: string;

  @ApiProperty({ example: 'owner@acme-clinic.com' })
  @IsEmail()
  ownerEmail: string;

  @ApiProperty({ example: 'S3curePassw0rd!' })
  @IsString()
  @MinLength(10)
  @MaxLength(128)
  ownerPassword: string;
}
