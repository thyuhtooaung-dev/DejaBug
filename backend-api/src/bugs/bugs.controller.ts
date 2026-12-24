import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { BugsService } from './bugs.service.js';
import { CreateBugDto } from './dto/create-bug.dto.js';
import { SearchBugsDto } from './dto/search-bugs.dto.js';

@Controller('bugs')
export class BugsController {
  constructor(private readonly bugsService: BugsService) {}

  @Post()
  create(@Body() dto: CreateBugDto) {
    return this.bugsService.ingest(dto);
  }

  @Post('search')
  search(@Body() dto: SearchBugsDto) {
    return this.bugsService.search(dto);
  }

  @Get()
  findAll() {
    return this.bugsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bugsService.findOne(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.bugsService.remove(id);
  }
}
