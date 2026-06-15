import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { MicroMajorService } from './micro-major.service';
import {
  CreateMicroMajorDto,
  UpdateMicroMajorDto,
  TransitionStatusDto,
} from './dto/micro-major.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Role } from '../common/enums';

@ApiTags('微专业管理')
@Controller('micro-majors')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class MicroMajorController {
  constructor(private readonly microMajorService: MicroMajorService) {}

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '创建微专业' })
  create(@Body() dto: CreateMicroMajorDto) {
    return this.microMajorService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: '获取微专业列表' })
  findAll() {
    return this.microMajorService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: '获取微专业详情' })
  findOne(@Param('id') id: string) {
    return this.microMajorService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '更新微专业信息' })
  update(@Param('id') id: string, @Body() dto: UpdateMicroMajorDto) {
    return this.microMajorService.update(id, dto);
  }

  @Post(':id/transition-status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '共建关系状态流转' })
  transitionStatus(@Param('id') id: string, @Body() dto: TransitionStatusDto) {
    return this.microMajorService.transitionStatus(id, dto.targetStatus);
  }

  @Post(':id/school-mentors/:mentorId')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '为微专业分配校内导师' })
  addSchoolMentor(
    @Param('id') id: string,
    @Param('mentorId') mentorId: string,
  ) {
    return this.microMajorService.addSchoolMentor(id, mentorId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '删除微专业' })
  remove(@Param('id') id: string) {
    return this.microMajorService.remove(id);
  }
}
