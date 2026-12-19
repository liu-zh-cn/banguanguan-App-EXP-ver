// Copyright (C) 2026 刘睦辰
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
export type Role = 'teacher' | 'student';

export interface ApiResult {
  ok: boolean;
  msg?: string;
  code?: string;
}

export interface User {
  id: string;
  _id?: string;
  openid: string;
  role: Role;
  name: string;
  className: string;
  subject: string;
  studentNo: string;
  gender: string;
  title: string;
  signature: string;
  classId: string;
  classIds: string[];
  applyClassId?: string;
  applyClassName?: string;
  applyTs?: number;
  quitClassId?: string;
  quitClassName?: string;
  quitTs?: number;
  verifiedTeacher?: boolean;
}

export interface AuthResult extends ApiResult {
  token?: string;
  openid: string;
  recoveryCode: string;
  user: User | null;
}

export interface RegisterResult extends ApiResult {
  userId: string;
  role: Role;
  recoveryCode?: string;
  user: User;
}

export interface ClassInfo {
  id: string;
  _id?: string;
  name: string;
  grade: string;
  motto: string;
  inviteCode?: string;
  ownerOpenid?: string;
  expectedCount: number;
  timetable: string[][] | null;
}

export interface TeacherInfo {
  openid: string;
  name: string;
  subject: string;
  isOwner: boolean;
  isMe: boolean;
}

export interface PendingTeacher {
  openid: string;
  name: string;
  subject: string;
  ts: number;
}

export interface QuitRequest {
  openid: string;
  name: string;
  no: string;
  ts: number;
}

export interface ClassOption {
  id: string;
  name: string;
  isOwner: boolean;
  active: boolean;
}

export interface MyClassResult extends ApiResult {
  user: User | null;
  class: ClassInfo | null;
  students: User[];
  teachers: TeacherInfo[];
  pending: PendingTeacher[];
  classes: ClassOption[];
  pendingApply: { classId: string; className: string; ts: number } | null;
  pendingQuit: { classId: string; className: string; ts: number } | null;
  quitRequests: QuitRequest[];
  isOwner: boolean;
}

export interface HomeworkItem {
  id: string;
  _id?: string;
  classId?: string;
  subject: string;
  title: string;
  content: string;
  deadline: string;
  ts: number;
  done?: number;
  late?: number;
  total?: number;
  myStatus?: '已提交' | '待完成';
  myContent?: string;
  myImages?: string[];
  myLate?: boolean;
  myScore?: number | null;
  myComment?: string;
  expired?: boolean;
}

export interface ListHomeworkResult extends ApiResult {
  role: Role;
  list: HomeworkItem[];
  total?: number;
  truncated?: boolean;
}

export interface SubmissionDone {
  openid: string;
  name: string;
  no: string;
  late: boolean;
  content: string;
  images: string[];
  ts: number;
  score: number | null;
  comment: string;
  graded: boolean;
}

export interface SubmissionMissing {
  openid: string;
  name: string;
  no: string;
  late: boolean;
}

export interface HomeworkDetailResult extends ApiResult {
  detail: boolean;
  homework: { id: string; title: string; subject: string; deadline: string };
  total: number;
  doneCount: number;
  lateCount: number;
  missing: SubmissionMissing[];
  done: SubmissionDone[];
}

export interface ExamItem {
  id: string;
  _id?: string;
  name: string;
  date: string;
  subjects: string[];
  fullScore: number;
  published: boolean;
  avg?: number;
  scoreCount?: number;
  hasScores?: boolean;
}

export interface ListExamsResult extends ApiResult {
  list: ExamItem[];
  role: Role;
  truncated: boolean;
  isOwner: boolean;
}

export interface ExamScoresResult extends ApiResult {
  exam: { name: string; date: string; fullScore: number; subjects: string[] };
  students: { openid: string; name: string; no: string }[];
  scores: Record<string, Record<string, number>>;
}

export interface MyScoreRow {
  subject: string;
  score: number;
  classAvg: number;
  classRank: number;
}

export interface MyScoresResult extends ApiResult {
  hasExam: boolean;
  exams?: { _id: string; name: string; date: string; fullScore: number; subjects: string[] }[];
  examId?: string;
  examName?: string;
  date?: string;
  fullScore?: number;
  truncated?: boolean;
  rows?: MyScoreRow[];
  total?: number;
  avg?: number;
  rank?: number;
  history?: { name: string; avg: number }[];
}

export interface StudentProfileResult extends ApiResult {
  student: { openid: string; name: string; no: string; gender: string; signature: string };
  exams: { examId: string; name: string; date: string; total: number; avg: number; fullScore: number }[];
  homework: { total: number; done: number; late: number; graded: number; avgScore: number | null };
  reviews: { type: string; content: string; ts: number; reply: string }[];
}

export interface ReviewItem {
  _id: string;
  type: string;
  content: string;
  subject: string;
  teacherName: string;
  studentName: string;
  reply: string;
  replyTs: number;
  ts: number;
}

export interface ListReviewsResult extends ApiResult {
  role: Role;
  list: ReviewItem[];
  truncated: boolean;
}

export interface ChartSeries {
  labels: string[];
  values: number[];
  max?: number;
}

export interface PieSeries {
  items: { name: string; value: number; color: string }[];
}

export interface ClassStatsResult extends ApiResult {
  hasData: boolean;
  overview: { studentCount: number | string; avgScore: number | string; excellentRate: number | string; passRate: number | string };
  subjectAvg: ChartSeries;
  trend: ChartSeries;
  dist: PieSeries;
  radar: ChartSeries;
  fullScore: number;
  excellentLine: number;
  passLine: number;
  goodLine: number;
  studentLatest: Record<string, number>;
}

export interface UploadResult extends ApiResult {
  url: string;
  mimeType: string;
  size: number;
}

export interface BroadcastResult extends ApiResult {
  className: string;
  broadcast: { ts: number; text: string } | null;
}

