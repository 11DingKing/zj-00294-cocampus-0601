import { Controller, Get, Param, Patch, Body, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { MentorService } from './mentor.service';
import {
  UpdateSchoolMentorDto,
  UpdateEnterpriseMentorDto,
} from './dto/mentor.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Role } from '../common/enums';

@ApiTags('导师管理')
@Controller('mentors')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class MentorController {
  constructor(private readonly mentorService: MentorService) {}

  @Get('school')
  @ApiOperation({ summary: '获取校内导师列表' })
  findAllSchoolMentors() {
    return this.mentorService.findAllSchoolMentors();
  }

  @Get('enterprise')
  @ApiOperation({ summary: '获取企业导师列表' })
  findAllEnterpriseMentors() {
    return this.mentorService.findAllEnterpriseMentors();
  }

  @Get('school/:id')
  @ApiOperation({ summary: '获取校内导师详情' })
  findSchoolMentor(@Param('id') id: string) {
    return this.mentorService.findSchoolMentor(id);
  }

  @Get('enterprise/:id')
  @ApiOperation({ summary: '获取企业导师详情' })
  findEnterpriseMentor(@Param('id') id: string) {
    return this.mentorService.findEnterpriseMentor(id);
  }

  @Patch('school/:id')
  @Roles(Role.ADMIN, Role.SCHOOL_MENTOR)
  @ApiOperation({ summary: '更新校内导师信息' })
  updateSchoolMentor(
    @Param('id') id: string,
    @Body() dto: UpdateSchoolMentorDto,
    @GetUser() user: any,
  ) {
    return this.mentorService.updateSchoolMentor(id, dto, user);
  }

  @Patch('enterprise/:id')
  @Roles(Role.ADMIN, Role.ENTERPRISE_MENTOR)
  @ApiOperation({ summary: '更新企业导师信息' })
  updateEnterpriseMentor(
    @Param('id') id: string,
    @Body() dto: UpdateEnterpriseMentorDto,
    @GetUser() user: any,
  ) {
    return this.mentorService.updateEnterpriseMentor(id, dto, user);
  }
}
