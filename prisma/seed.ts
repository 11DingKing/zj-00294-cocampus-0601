import { PrismaClient } from '@prisma/client';
import { Role, CooperationStatus, ApplicationStatus, ProjectStatus, PositionStatus } from '../src/common/enums';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('开始初始化示例数据...');

  const hashedPassword = await bcrypt.hash('123456', 10);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password: hashedPassword,
      realName: '系统管理员',
      email: 'admin@cocampus.edu',
      role: Role.ADMIN,
    },
  });
  console.log('✅ 创建管理员账号: admin / 123456');

  const schoolMentor1 = await prisma.user.upsert({
    where: { username: 'teacher1' },
    update: {},
    create: {
      username: 'teacher1',
      password: hashedPassword,
      realName: '张教授',
      email: 'zhang@university.edu',
      role: Role.SCHOOL_MENTOR,
      schoolMentor: {
        create: {
          department: '计算机科学与技术学院',
          title: '教授',
          researchField: '人工智能与机器学习',
        },
      },
    },
    include: { schoolMentor: true },
  });
  console.log('✅ 创建校内导师: teacher1 / 123456 (张教授)');

  const schoolMentor2 = await prisma.user.upsert({
    where: { username: 'teacher2' },
    update: {},
    create: {
      username: 'teacher2',
      password: hashedPassword,
      realName: '李副教授',
      email: 'li@university.edu',
      role: Role.SCHOOL_MENTOR,
      schoolMentor: {
        create: {
          department: '软件学院',
          title: '副教授',
          researchField: '软件工程与系统架构',
        },
      },
    },
    include: { schoolMentor: true },
  });
  console.log('✅ 创建校内导师: teacher2 / 123456 (李副教授)');

  const enterprise1 = await prisma.enterprise.upsert({
    where: { name: '字节跳动科技有限公司' },
    update: {},
    create: {
      name: '字节跳动科技有限公司',
      industry: '互联网',
      scale: '10000人以上',
      description: '字节跳动是一家全球化的互联网科技公司，旗下产品包括今日头条、抖音、TikTok等，致力于通过技术创新连接全球用户。',
      contactPerson: '王经理',
      contactPhone: '13800138001',
      contactEmail: 'hr@bytedance.com',
      address: '北京市海淀区知春路',
      createdById: admin.id,
    },
  });
  console.log('✅ 创建合作企业: 字节跳动科技有限公司');

  const enterprise2 = await prisma.enterprise.upsert({
    where: { name: '阿里巴巴集团' },
    update: {},
    create: {
      name: '阿里巴巴集团',
      industry: '电子商务与云计算',
      scale: '10000人以上',
      description: '阿里巴巴集团是全球领先的电子商务和云计算公司，业务涵盖电商、金融、物流、云计算等多个领域。',
      contactPerson: '刘总监',
      contactPhone: '13800138002',
      contactEmail: 'campus@alibaba.com',
      address: '杭州市余杭区文一西路',
      createdById: admin.id,
    },
  });
  console.log('✅ 创建合作企业: 阿里巴巴集团');

  const enterpriseMentor1 = await prisma.user.upsert({
    where: { username: 'mentor1' },
    update: {},
    create: {
      username: 'mentor1',
      password: hashedPassword,
      realName: '陈工程师',
      email: 'chen@bytedance.com',
      role: Role.ENTERPRISE_MENTOR,
      enterpriseMentor: {
        create: {
          enterpriseId: enterprise1.id,
          position: '高级架构师',
          expertise: '分布式系统、微服务架构、Go语言开发',
        },
      },
    },
    include: { enterpriseMentor: true },
  });
  console.log('✅ 创建企业导师: mentor1 / 123456 (陈工程师 - 字节跳动)');

  const enterpriseMentor2 = await prisma.user.upsert({
    where: { username: 'mentor2' },
    update: {},
    create: {
      username: 'mentor2',
      password: hashedPassword,
      realName: '周技术专家',
      email: 'zhou@alibaba.com',
      role: Role.ENTERPRISE_MENTOR,
      enterpriseMentor: {
        create: {
          enterpriseId: enterprise2.id,
          position: '技术专家',
          expertise: '云原生、Kubernetes、Java后端开发',
        },
      },
    },
    include: { enterpriseMentor: true },
  });
  console.log('✅ 创建企业导师: mentor2 / 123456 (周技术专家 - 阿里巴巴)');

  const microMajor1 = await prisma.microMajor.upsert({
    where: { code: 'MAI001' },
    update: {},
    create: {
      name: '人工智能应用开发微专业',
      code: 'MAI001',
      description: '本微专业由学校与字节跳动深度共建，聚焦人工智能在实际业务中的应用，培养学生掌握机器学习、深度学习、自然语言处理等核心技术，并通过企业真实项目实践提升工程能力。',
      duration: 12,
      credit: 18,
      maxStudents: 50,
      cooperationStatus: CooperationStatus.RUNNING,
      enterpriseId: enterprise1.id,
      signDate: new Date('2026-01-15'),
      startDate: new Date('2026-03-01'),
      endDate: new Date('2027-03-01'),
      schoolMentors: {
        connect: [{ id: schoolMentor1.schoolMentor?.id }],
      },
    },
  });
  console.log('✅ 创建微专业: 人工智能应用开发微专业 (字节跳动共建)');

  const microMajor2 = await prisma.microMajor.upsert({
    where: { code: 'MCS001' },
    update: {},
    create: {
      name: '云原生软件开发微专业',
      code: 'MCS001',
      description: '本微专业由学校与阿里巴巴集团深度共建，培养学生掌握云原生技术栈，包括容器化、Kubernetes编排、微服务设计、DevOps等现代软件开发实践。',
      duration: 12,
      credit: 18,
      maxStudents: 45,
      cooperationStatus: CooperationStatus.RUNNING,
      enterpriseId: enterprise2.id,
      signDate: new Date('2026-02-01'),
      startDate: new Date('2026-03-15'),
      endDate: new Date('2027-03-15'),
      schoolMentors: {
        connect: [{ id: schoolMentor2.schoolMentor?.id }],
      },
    },
  });
  console.log('✅ 创建微专业: 云原生软件开发微专业 (阿里巴巴共建)');

  const studentNames = [
    { name: '小明', no: '2024001' },
    { name: '小红', no: '2024002' },
    { name: '小刚', no: '2024003' },
    { name: '小丽', no: '2024004' },
    { name: '小华', no: '2024005' },
    { name: '小强', no: '2024006' },
    { name: '小芳', no: '2024007' },
    { name: '小军', no: '2024008' },
  ];

  const students: any[] = [];
  for (let i = 0; i < studentNames.length; i++) {
    const s = studentNames[i];
    const student = await prisma.user.upsert({
      where: { username: `student${i + 1}` },
      update: {},
      create: {
        username: `student${i + 1}`,
        password: hashedPassword,
        realName: s.name,
        email: `student${i + 1}@university.edu`,
        role: Role.STUDENT,
        student: {
          create: {
            studentNo: s.no,
            department: i < 4 ? '计算机科学与技术学院' : '软件学院',
            major: i < 4 ? '计算机科学与技术' : '软件工程',
            grade: '2024级',
            className: `本科${i + 1}班`,
          },
        },
      },
      include: { student: true },
    });
    students.push(student);
    console.log(`✅ 创建学生: student${i + 1} / 123456 (${s.name})`);
  }

  const enrollments: any[] = [];
  for (let i = 0; i < students.length; i++) {
    const student = students[i];
    const microMajor = i < 4 ? microMajor1 : microMajor2;
    const schoolMentor = i < 4 ? schoolMentor1 : schoolMentor2;
    const enterpriseMentor = i < 4 ? enterpriseMentor1 : enterpriseMentor2;

    const enrollment = await prisma.enrollment.upsert({
      where: {
        studentId_microMajorId: {
          studentId: student.student!.id,
          microMajorId: microMajor.id,
        },
      },
      update: {},
      create: {
        studentId: student.student!.id,
        microMajorId: microMajor.id,
        schoolMentorId: schoolMentor.schoolMentor!.id,
        enterpriseMentorId: enterpriseMentor.enterpriseMentor!.id,
        enrollDate: new Date(`2026-03-${10 + i}`),
      },
    });
    enrollments.push(enrollment);
    console.log(`✅ ${student.realName} 报名 ${microMajor.name}`);
  }

  const project1 = await prisma.project.upsert({
    where: { id: 'proj-bytedance-001' },
    update: {},
    create: {
      id: 'proj-bytedance-001',
      name: '抖音内容推荐算法优化',
      description: '基于用户行为数据，优化抖音短视频内容推荐算法，提升用户留存和观看时长。',
      requirements: '掌握Python、机器学习基础，了解推荐系统常用算法。',
      difficulty: '中等',
      status: ProjectStatus.IN_PROGRESS,
      enterpriseId: enterprise1.id,
      microMajorId: microMajor1.id,
      mentorId: enterpriseMentor1.enterpriseMentor!.id,
      startDate: new Date('2026-04-01'),
      endDate: new Date('2026-09-30'),
    },
  });
  console.log('✅ 创建企业项目: 抖音内容推荐算法优化 (字节跳动)');

  const project2 = await prisma.project.upsert({
    where: { id: 'proj-bytedance-002' },
    update: {},
    create: {
      id: 'proj-bytedance-002',
      name: '飞书智能客服机器人',
      description: '开发基于大语言模型的智能客服机器人，实现自动答疑、工单分类等功能。',
      requirements: '熟悉NLP相关技术，有Python开发经验，了解LangChain等框架。',
      difficulty: '较难',
      status: ProjectStatus.NOT_STARTED,
      enterpriseId: enterprise1.id,
      microMajorId: microMajor1.id,
      mentorId: enterpriseMentor1.enterpriseMentor!.id,
      startDate: new Date('2026-05-01'),
      endDate: new Date('2026-10-31'),
    },
  });
  console.log('✅ 创建企业项目: 飞书智能客服机器人 (字节跳动)');

  const project3 = await prisma.project.upsert({
    where: { id: 'proj-alibaba-001' },
    update: {},
    create: {
      id: 'proj-alibaba-001',
      name: '电商订单系统微服务改造',
      description: '将传统单体电商订单系统改造为基于Kubernetes的微服务架构，提升系统可扩展性和维护性。',
      requirements: '熟悉Java后端开发，了解微服务设计原则，有Docker使用经验。',
      difficulty: '较难',
      status: ProjectStatus.IN_PROGRESS,
      enterpriseId: enterprise2.id,
      microMajorId: microMajor2.id,
      mentorId: enterpriseMentor2.enterpriseMentor!.id,
      startDate: new Date('2026-04-15'),
      endDate: new Date('2026-10-15'),
    },
  });
  console.log('✅ 创建企业项目: 电商订单系统微服务改造 (阿里巴巴)');

  const position1 = await prisma.trainingPosition.upsert({
    where: { id: 'pos-bytedance-001' },
    update: {},
    create: {
      id: 'pos-bytedance-001',
      name: '算法工程师实训岗',
      description: '参与抖音推荐算法团队的日常工作，包括数据处理、模型训练、效果评估等。',
      requirements: '机器学习基础扎实，Python编程熟练，有数据分析经验优先。',
      department: '抖音算法部',
      totalQuota: 3,
      waitlistQuota: 3,
      status: PositionStatus.OPEN,
      enterpriseId: enterprise1.id,
      microMajorId: microMajor1.id,
      mentorId: enterpriseMentor1.enterpriseMentor!.id,
      startDate: new Date('2026-05-01'),
      endDate: new Date('2026-11-30'),
    },
  });
  console.log('✅ 创建实训岗: 算法工程师实训岗 (字节跳动, 3个名额)');

  const position2 = await prisma.trainingPosition.upsert({
    where: { id: 'pos-bytedance-002' },
    update: {},
    create: {
      id: 'pos-bytedance-002',
      name: '后端开发工程师实训岗',
      description: '参与飞书产品线的后端服务开发，使用Go语言构建高并发分布式系统。',
      requirements: 'Go或Java语言熟练，了解分布式系统概念，有Web开发经验。',
      department: '飞书后端开发部',
      totalQuota: 2,
      waitlistQuota: 2,
      status: PositionStatus.OPEN,
      enterpriseId: enterprise1.id,
      microMajorId: microMajor1.id,
      mentorId: enterpriseMentor1.enterpriseMentor!.id,
      startDate: new Date('2026-05-01'),
      endDate: new Date('2026-11-30'),
    },
  });
  console.log('✅ 创建实训岗: 后端开发工程师实训岗 (字节跳动, 2个名额)');

  const position3 = await prisma.trainingPosition.upsert({
    where: { id: 'pos-alibaba-001' },
    update: {},
    create: {
      id: 'pos-alibaba-001',
      name: '云原生开发实训岗',
      description: '参与阿里云原生平台的开发工作，包括Kubernetes Operator开发、服务网格优化等。',
      requirements: '熟悉Linux系统，了解容器技术，有Go或Python开发经验。',
      department: '阿里云智能基础产品事业部',
      totalQuota: 2,
      waitlistQuota: 2,
      status: PositionStatus.OPEN,
      enterpriseId: enterprise2.id,
      microMajorId: microMajor2.id,
      mentorId: enterpriseMentor2.enterpriseMentor!.id,
      startDate: new Date('2026-05-15'),
      endDate: new Date('2026-12-15'),
    },
  });
  console.log('✅ 创建实训岗: 云原生开发实训岗 (阿里巴巴, 2个名额)');

  const position4 = await prisma.trainingPosition.upsert({
    where: { id: 'pos-alibaba-002' },
    update: {},
    create: {
      id: 'pos-alibaba-002',
      name: 'Java后端开发实训岗',
      description: '参与淘宝核心交易系统的开发维护，学习大型电商系统的架构设计与性能优化。',
      requirements: 'Java基础扎实，熟悉Spring框架，了解MySQL数据库。',
      department: '淘宝技术部',
      totalQuota: 2,
      waitlistQuota: 2,
      status: PositionStatus.OPEN,
      enterpriseId: enterprise2.id,
      microMajorId: microMajor2.id,
      mentorId: enterpriseMentor2.enterpriseMentor!.id,
      startDate: new Date('2026-05-15'),
      endDate: new Date('2026-12-15'),
    },
  });
  console.log('✅ 创建实训岗: Java后端开发实训岗 (阿里巴巴, 2个名额)');

  console.log('\n--- 模拟学生申请实训岗 ---');

  const apps = [
    { studentIdx: 0, positionId: position1.id, status: ApplicationStatus.APPROVED, waitlist: null },
    { studentIdx: 1, positionId: position1.id, status: ApplicationStatus.APPROVED, waitlist: null },
    { studentIdx: 2, positionId: position1.id, status: ApplicationStatus.WAITLISTED, waitlist: 1 },
    { studentIdx: 3, positionId: position2.id, status: ApplicationStatus.APPROVED, waitlist: null },
    { studentIdx: 4, positionId: position3.id, status: ApplicationStatus.APPROVED, waitlist: null },
    { studentIdx: 5, positionId: position3.id, status: ApplicationStatus.WAITLISTED, waitlist: 1 },
    { studentIdx: 6, positionId: position4.id, status: ApplicationStatus.APPROVED, waitlist: null },
    { studentIdx: 7, positionId: position4.id, status: ApplicationStatus.PENDING, waitlist: null },
  ];

  for (const app of apps) {
    const student = students[app.studentIdx];
    const enrollment = enrollments[app.studentIdx];

    await prisma.positionApplication.upsert({
      where: {
        positionId_studentId: {
          positionId: app.positionId,
          studentId: student.student!.id,
        },
      },
      update: {},
      create: {
        positionId: app.positionId,
        enrollmentId: enrollment.id,
        studentId: student.student!.id,
        status: app.status,
        waitlistOrder: app.waitlist,
        applyDate: new Date(`2026-04-${10 + app.studentIdx}`),
        approveDate: app.status === ApplicationStatus.APPROVED ? new Date(`2026-04-${20 + app.studentIdx}`) : null,
        onboardDate: app.status === ApplicationStatus.APPROVED ? new Date(`2026-05-${1 + app.studentIdx}`) : null,
      },
    });
    console.log(
      `✅ ${student.realName} 申请 ${app.positionId.includes('bytedance') ? '字节跳动' : '阿里巴巴'} 实训岗 - ${app.status}`,
    );
  }

  await prisma.trainingPosition.update({
    where: { id: position1.id },
    data: { filledQuota: 2, status: PositionStatus.FILLED },
  });
  await prisma.trainingPosition.update({
    where: { id: position2.id },
    data: { filledQuota: 1 },
  });
  await prisma.trainingPosition.update({
    where: { id: position3.id },
    data: { filledQuota: 1 },
  });
  await prisma.trainingPosition.update({
    where: { id: position4.id },
    data: { filledQuota: 1 },
  });

  console.log('\n--- 模拟项目组队 ---');

  const teamMembers = [
    { studentIdx: 0, projectId: project1.id, role: '算法工程师' },
    { studentIdx: 1, projectId: project1.id, role: '数据工程师' },
    { studentIdx: 2, projectId: project2.id, role: '后端开发' },
    { studentIdx: 4, projectId: project3.id, role: 'Java开发工程师' },
    { studentIdx: 6, projectId: project3.id, role: '运维工程师' },
  ];

  for (const tm of teamMembers) {
    const student = students[tm.studentIdx];
    const enrollment = enrollments[tm.studentIdx];

    await prisma.projectTeamMember.upsert({
      where: {
        projectId_studentId: {
          projectId: tm.projectId,
          studentId: student.student!.id,
        },
      },
      update: {},
      create: {
        projectId: tm.projectId,
        enrollmentId: enrollment.id,
        studentId: student.student!.id,
        role: tm.role,
        joinDate: new Date(`2026-04-${25 + tm.studentIdx}`),
      },
    });
    console.log(`✅ ${student.realName} 加入项目 ${tm.projectId.includes('bytedance') ? '字节跳动' : '阿里巴巴'} - ${tm.role}`);
  }

  console.log('\n--- 模拟双导师评价 ---');

  for (let i = 0; i < 4; i++) {
    const enrollment = enrollments[i];
    const student = students[i];

    if (i === 0 || i === 1) {
      const enterpriseEval = await prisma.evaluation.create({
        data: {
          type: 'ENTERPRISE_PERFORMANCE',
          stage: 1,
          title: '第1阶段企业在岗表现评价',
          content: `${student.realName}同学在岗期间表现优秀，能够快速学习新技术，独立完成分配的开发任务，代码质量高，团队协作良好。`,
          score: 92,
          maxScore: 100,
          weight: 1.0,
          enrollmentId: enrollment.id,
          enterpriseMentorId: i < 4 ? enterpriseMentor1.enterpriseMentor!.id : enterpriseMentor2.enterpriseMentor!.id,
        },
      });

      const schoolEval = await prisma.evaluation.create({
        data: {
          type: 'SCHOOL_ACADEMIC',
          stage: 1,
          title: '第1阶段学业评价',
          content: `${student.realName}同学学习态度认真，理论基础扎实，能够将课堂知识应用到企业实践中，阶段考核成绩优异。`,
          score: 88,
          maxScore: 100,
          weight: 1.0,
          enrollmentId: enrollment.id,
          schoolMentorId: i < 4 ? schoolMentor1.schoolMentor!.id : schoolMentor2.schoolMentor!.id,
        },
      });

      await prisma.evaluation.create({
        data: {
          type: 'COMPREHENSIVE',
          stage: 1,
          title: '第1阶段综合评定',
          content: `企业导师评价(92分 * 1.0权重) + 校内导师评价(88分 * 1.0权重) = 90分`,
          score: 90,
          maxScore: 100,
          weight: 1.0,
          enrollmentId: enrollment.id,
          components: {
            connect: [{ id: enterpriseEval.id }, { id: schoolEval.id }],
          },
        },
      });

      console.log(`✅ ${student.realName} - 第1阶段评价完成 (企业:92, 校内:88, 综合:90)`);
    }
  }

  console.log('\n🎉 示例数据初始化完成！');
  console.log('\n📋 测试账号：');
  console.log('  管理员: admin / 123456');
  console.log('  校内导师: teacher1 / 123456, teacher2 / 123456');
  console.log('  企业导师: mentor1 / 123456 (字节跳动), mentor2 / 123456 (阿里巴巴)');
  console.log('  学生: student1~student8 / 123456');
  console.log('\n🏢 合作企业：');
  console.log('  1. 字节跳动科技有限公司');
  console.log('     - 微专业: 人工智能应用开发');
  console.log('     - 项目: 抖音内容推荐算法优化、飞书智能客服机器人');
  console.log('     - 实训岗: 算法工程师(3人)、后端开发(2人)');
  console.log('  2. 阿里巴巴集团');
  console.log('     - 微专业: 云原生软件开发');
  console.log('     - 项目: 电商订单系统微服务改造');
  console.log('     - 实训岗: 云原生开发(2人)、Java后端开发(2人)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
