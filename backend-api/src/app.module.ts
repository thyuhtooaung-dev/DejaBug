import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { BugsModule } from './bugs/bugs.module.js';
import { validateEnv } from './config/env.validation.js';
import { DatabaseModule } from './database/database.module.js';
import { OllamaModule } from './ollama/ollama.module.js';
import { RagModule } from './rag/rag.module.js';
import { RelearnModule } from './relearn/relearn.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    DatabaseModule,
    OllamaModule,
    BugsModule,
    RagModule,
    RelearnModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
