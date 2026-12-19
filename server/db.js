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
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS identities (
  openid TEXT PRIMARY KEY,
  recoveryCode TEXT NOT NULL UNIQUE,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  openid TEXT NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  openid TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'teacher',
  name TEXT NOT NULL DEFAULT '',
  className TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  studentNo TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  signature TEXT NOT NULL DEFAULT '',
  classId TEXT NOT NULL DEFAULT '',
  classIds TEXT NOT NULL DEFAULT '[]',
  applyClassId TEXT NOT NULL DEFAULT '',
  applyClassName TEXT NOT NULL DEFAULT '',
  applyTs INTEGER NOT NULL DEFAULT 0,
  quitClassId TEXT NOT NULL DEFAULT '',
  quitClassName TEXT NOT NULL DEFAULT '',
  quitTs INTEGER NOT NULL DEFAULT 0,
  verifiedTeacher INTEGER NOT NULL DEFAULT 0,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT '',
  motto TEXT NOT NULL DEFAULT '',
  inviteCode TEXT NOT NULL UNIQUE,
  ownerOpenid TEXT NOT NULL,
  expectedCount INTEGER NOT NULL DEFAULT 0,
  timetable TEXT,
  timetableTs INTEGER NOT NULL DEFAULT 0,
  timetableBy TEXT NOT NULL DEFAULT '',
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS homeworks (
  id TEXT PRIMARY KEY,
  classId TEXT NOT NULL,
  className TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  deadline TEXT NOT NULL DEFAULT '',
  teacherOpenid TEXT NOT NULL,
  ts INTEGER NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  homeworkId TEXT NOT NULL,
  classId TEXT NOT NULL,
  studentOpenid TEXT NOT NULL,
  studentName TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '已提交',
  content TEXT NOT NULL DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  late INTEGER NOT NULL DEFAULT 0,
  score REAL,
  comment TEXT NOT NULL DEFAULT '',
  gradedAt INTEGER NOT NULL DEFAULT 0,
  gradedBy TEXT NOT NULL DEFAULT '',
  submittedAt INTEGER NOT NULL DEFAULT 0,
  ts INTEGER NOT NULL,
  UNIQUE(homeworkId, studentOpenid)
);

CREATE TABLE IF NOT EXISTS exams (
  id TEXT PRIMARY KEY,
  classId TEXT NOT NULL,
  className TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  date TEXT NOT NULL DEFAULT '',
  subjects TEXT NOT NULL DEFAULT '[]',
  fullScore INTEGER NOT NULL DEFAULT 100,
  published INTEGER NOT NULL DEFAULT 0,
  teacherOpenid TEXT NOT NULL,
  ts INTEGER NOT NULL,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS scores (
  id TEXT PRIMARY KEY,
  classId TEXT NOT NULL,
  examId TEXT NOT NULL,
  studentOpenid TEXT NOT NULL,
  studentName TEXT NOT NULL DEFAULT '',
  scores TEXT NOT NULL DEFAULT '{}',
  updatedAt INTEGER NOT NULL,
  ts INTEGER NOT NULL,
  UNIQUE(examId, studentOpenid)
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  classId TEXT NOT NULL,
  studentOpenid TEXT NOT NULL,
  studentName TEXT NOT NULL DEFAULT '',
  teacherOpenid TEXT NOT NULL,
  teacherName TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '综合',
  type TEXT NOT NULL DEFAULT '表扬',
  content TEXT NOT NULL,
  reply TEXT NOT NULL DEFAULT '',
  replyTs INTEGER NOT NULL DEFAULT 0,
  ts INTEGER NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS broadcasts (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  classId TEXT NOT NULL,
  className TEXT NOT NULL DEFAULT '',
  fromOpenid TEXT NOT NULL DEFAULT '',
  ts INTEGER NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS code_fails (
  key TEXT PRIMARY KEY,
  openid TEXT NOT NULL DEFAULT '',
  count INTEGER NOT NULL DEFAULT 0,
  lastFail INTEGER NOT NULL DEFAULT 0,
  blockedUntil INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS rate_limits (
  id TEXT PRIMARY KEY,
  openid TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT '',
  count INTEGER NOT NULL DEFAULT 1,
  ts INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_class ON users(classId, role);
CREATE INDEX IF NOT EXISTS idx_users_apply ON users(applyClassId, role);
CREATE INDEX IF NOT EXISTS idx_users_quit ON users(quitClassId, role);
CREATE INDEX IF NOT EXISTS idx_homeworks_class_ts ON homeworks(classId, ts DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_homework ON submissions(homeworkId, status);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(studentOpenid);
CREATE INDEX IF NOT EXISTS idx_exams_class_ts ON exams(classId, ts DESC);
CREATE INDEX IF NOT EXISTS idx_scores_exam ON scores(examId);
CREATE INDEX IF NOT EXISTS idx_scores_student ON scores(studentOpenid);
CREATE INDEX IF NOT EXISTS idx_reviews_teacher_ts ON reviews(teacherOpenid, ts DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_student_ts ON reviews(studentOpenid, ts DESC);
CREATE INDEX IF NOT EXISTS idx_broadcasts_class_ts ON broadcasts(classId, ts DESC);
`;

function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec(SCHEMA);
  return db;
}

module.exports = { openDatabase, SCHEMA };

