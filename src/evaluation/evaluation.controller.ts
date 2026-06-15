import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { EvaluationService } from './evaluation.service';
import { CreateEvaluationDto, UpdateEvaluationDto } from './dto/evaluation.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Role } from '../common/enums';

@ApiTags('评价管理')
@Controller('evaluations')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class EvaluationController {
  constructor(private readonly evaluationService: EvaluationService) {}

  @Post()
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '创建评价（企业导师评表现/校内导师评学业）' })
  create(@Body() dto: CreateEvaluationDto, @GetUser() user: any) {
    return this.evaluationService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: '获取评价列表' })
  findAll(@Query('enrollmentId') enrollmentId?: string) {
    return this.evaluationService.findAll(enrollmentId);
  }

  @Get('my')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取我的评价' })
  getMyEvaluations(@GetUser() user: any) {
    return this.evaluationService.getMyEvaluations(user);
  }

  @Get('student/:studentId')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '获取指定学生的评价' })
  getEvaluationsByStudent(@Param('studentId') studentId: string) {
    return this.evaluationService.getEvaluationsByStudent(studentId);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取评价详情' })
  findOne(@Param('id') id: string) {
    return this.evaluationService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '更新评价' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateEvaluationDto,
    @GetUser() user: any,
  ) {
    return this.evaluationService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '删除评价' })
  remove(@Param('id') id: string, @GetUser() user: any) {
    return this.evaluationService.remove(id, user);
  }
}
