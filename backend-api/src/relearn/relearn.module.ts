import { Module } from '@nestjs/common';
import { RelearnController } from './relearn.controller.js';
import { RelearnService } from './relearn.service.js';

@Module({
  controllers: [RelearnController],
  providers: [RelearnService],
})
export class RelearnModule {}
