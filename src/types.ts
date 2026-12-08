export type Site = {
  id: string;
  name: string;
  city: string;
  shiftStart: string;
  shiftEnd: string;
  employeeCount?: number;
};

export type Employee = {
  id: string;
  name: string;
  position: string;
  siteId: string;
  siteName: string;
};

export type AttendanceRecord = {
  id: number;
  employeeId: string;
  employeeName: string;
  position: string;
  siteId: string;
  siteName: string;
  shiftStart: string;
  shiftEnd: string;
  date: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  late: boolean;
  durationMinutes: number | null;
};

export type TodayResponse = {
  employee: Employee & { active: number; city: string; shiftStart: string; shiftEnd: string };
  record: AttendanceRecord | null;
};

export type MetaResponse = {
  sites: Site[];
  employees: Employee[];
  now: string;
  date: string;
  time: string;
};

export type HistorySummary = {
  total: number;
  completed: number;
  open: number;
  late: number;
  averageMinutes: number;
  totalMinutes: number;
};

export type HistoryResponse = {
  range: { from: string; to: string };
  summary: HistorySummary;
  records: AttendanceRecord[];
};

export type CheckResponse = {
  message: string;
  employee: Employee;
  record: AttendanceRecord;
};

export type ApiErrorBody = {
  error: { code: string; message: string };
};

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}