import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { StudentService } from './student.service';
import { UpdateStudentDto, EnrollDto } from './dto/student.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Role } from '../common/enums';

@ApiTags('学生管理')
@Controller('students')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '获取学生列表' })
  findAll() {
    return this.studentService.findAll();
  }

  @Get('me')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取当前学生信息' })
  getMe(@GetUser() user: any) {
    return this.studentService.findByUserId(user.id);
  }

  @Get('my-enrollments')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取我的微专业报名记录' })
  getMyEnrollments(@GetUser() user: any) {
    return this.studentService.getMyEnrollments(user);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取学生详情' })
  findOne(@Param('id') id: string) {
    return this.studentService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.STUDENT)
  @ApiOperation({ summary: '更新学生信息' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateStudentDto,
    @GetUser() user: any,
  ) {
    return this.studentService.update(id, dto, user);
  }

  @Post('enroll')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '学生报名微专业' })
  enroll(@Body() dto: EnrollDto, @GetUser() user: any) {
    return this.studentService.enroll(dto, user);
  }

  @Post(':enrollmentId/assign-mentors')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: '为学生分配双导师' })
  assignMentors(
    @Param('enrollmentId') enrollmentId: string,
    @Body() body: { schoolMentorId: string; enterpriseMentorId: string },
  ) {
    return this.studentService.assignMentors(
      enrollmentId,
      body.schoolMentorId,
      body.enterpriseMentorId,
    );
  }

  @Get('my-outcome-stats')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: '获取我的实训成果统计' })
  getMyOutcomeStats(@GetUser() user: any) {
    return this.studentService.getMyTrainingOutcomeStats(user);
  }

  @Get(':id/outcome-stats')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '获取学生实训成果统计' })
  getOutcomeStats(@Param('id') id: string) {
    return this.studentService.getTrainingOutcomeStats(id);
  }
}
