import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';

import { AppConfig } from '../../config/configuration';

@Injectable()
export class PasswordService {
  constructor(private readonly configService: ConfigService<AppConfig, true>) {}

  hash(plainText: string): Promise<string> {
    const saltRounds = this.configService.get('security', { infer: true }).bcryptSaltRounds;
    return bcrypt.hash(plainText, saltRounds);
  }

  compare(plainText: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plainText, hash);
  }
}
