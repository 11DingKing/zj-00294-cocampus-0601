export enum Role {
  ADMIN = 'ADMIN',
  SCHOOL_MENTOR = 'SCHOOL_MENTOR',
  ENTERPRISE_MENTOR = 'ENTERPRISE_MENTOR',
  STUDENT = 'STUDENT',
}

export enum CooperationStatus {
  NEGOTIATING = 'NEGOTIATING',
  SIGNED = 'SIGNED',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
}

export enum ApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  WAITLISTED = 'WAITLISTED',
  CANCELLED = 'CANCELLED',
}

export enum PositionStatus {
  OPEN = 'OPEN',
  FILLED = 'FILLED',
  CLOSED = 'CLOSED',
}

export enum ProjectStatus {
  NOT_STARTED = 'NOT_STARTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum EvaluationType {
  ENTERPRISE_PERFORMANCE = 'ENTERPRISE_PERFORMANCE',
  SCHOOL_ACADEMIC = 'SCHOOL_ACADEMIC',
  COMPREHENSIVE = 'COMPREHENSIVE',
}

export enum OutcomeType {
  WORK = 'WORK',
  REPORT = 'REPORT',
  LAUNCHED_FEATURE = 'LAUNCHED_FEATURE',
}

export enum ReviewStatus {
  SUBMITTED = 'SUBMITTED',
  SCHOOL_APPROVED = 'SCHOOL_APPROVED',
  ENTERPRISE_APPROVED = 'ENTERPRISE_APPROVED',
  BOTH_APPROVED = 'BOTH_APPROVED',
  REJECTED = 'REJECTED',
}

export enum CreditStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum FinalGrade {
  A = 'A',
  B = 'B',
  C = 'C',
  D = 'D',
}

export const GRADE_CREDIT_MAP: Record<FinalGrade, number> = {
  [FinalGrade.A]: 2,
  [FinalGrade.B]: 1.5,
  [FinalGrade.C]: 1,
  [FinalGrade.D]: 0,
};

export function scoreToGrade(score: number): FinalGrade {
  if (score >= 90) return FinalGrade.A;
  if (score >= 75) return FinalGrade.B;
  if (score >= 60) return FinalGrade.C;
  return FinalGrade.D;
}
