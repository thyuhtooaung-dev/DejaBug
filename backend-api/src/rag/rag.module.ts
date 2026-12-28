import { Module } from '@nestjs/common';
import { BugsModule } from '../bugs/bugs.module.js';
import { RagController } from './rag.controller.js';

@Module({
  imports: [BugsModule],
  controllers: [RagController],
})
export class RagModule {}
