import { Body, Controller, Post } from '@nestjs/common';
import { GenerateRelearnDto } from './dto/generate-relearn.dto.js';
import { RelearnService } from './relearn.service.js';

@Controller('relearn')
export class RelearnController {
  constructor(private readonly relearnService: RelearnService) {}

  @Post('generate')
  generate(@Body() dto: GenerateRelearnDto) {
    return this.relearnService.generate(dto);
  }
}
