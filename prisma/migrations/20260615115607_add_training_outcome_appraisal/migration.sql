-- CreateTable
CREATE TABLE "TrainingOutcome" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "stage" INTEGER NOT NULL,
    "reviewStatus" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "finalGrade" TEXT,
    "convertedCredits" REAL,
    "creditStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "projectId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "schoolMentorId" TEXT,
    "schoolMentorScore" INTEGER,
    "schoolMentorGrade" TEXT,
    "schoolMentorComment" TEXT,
    "schoolMentorReviewedAt" DATETIME,
    "enterpriseMentorId" TEXT,
    "enterpriseMentorScore" INTEGER,
    "enterpriseMentorGrade" TEXT,
    "enterpriseMentorComment" TEXT,
    "enterpriseMentorReviewedAt" DATETIME,
    CONSTRAINT "TrainingOutcome_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TrainingOutcome_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TrainingOutcome_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TrainingOutcome_schoolMentorId_fkey" FOREIGN KEY ("schoolMentorId") REFERENCES "SchoolMentor" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TrainingOutcome_enterpriseMentorId_fkey" FOREIGN KEY ("enterpriseMentorId") REFERENCES "EnterpriseMentor" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TrainingAppraisal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "schoolMentorId" TEXT,
    "enterpriseMentorId" TEXT,
    "totalOutcomes" INTEGER NOT NULL DEFAULT 0,
    "approvedOutcomes" INTEGER NOT NULL DEFAULT 0,
    "totalCredits" REAL NOT NULL DEFAULT 0,
    "contribution" TEXT NOT NULL,
    "outcomeList" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TrainingAppraisal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TrainingAppraisal_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TrainingAppraisal_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TrainingAppraisal_schoolMentorId_fkey" FOREIGN KEY ("schoolMentorId") REFERENCES "SchoolMentor" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TrainingAppraisal_enterpriseMentorId_fkey" FOREIGN KEY ("enterpriseMentorId") REFERENCES "EnterpriseMentor" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TrainingAppraisal_projectId_studentId_key" ON "TrainingAppraisal"("projectId", "studentId");
