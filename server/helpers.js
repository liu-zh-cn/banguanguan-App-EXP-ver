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
const crypto = require('node:crypto');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function id(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
}

function nowMs() {
  return Date.now();
}

function parseJson(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (_) {
    return fallback;
  }
}

function clean(value, max = 100) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function cleanSingleLine(value, max = 100) {
  return clean(value, max * 2).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function randomCode(length = 6, chars = CODE_CHARS) {
  let out = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function normalizeInviteCode(value) {
  return clean(value, 30).toUpperCase();
}

function formatRecoveryCode(chars) {
  const normalized = String(chars || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return normalized.length === 8 ? `BG-${normalized.slice(0, 4)}-${normalized.slice(4)}` : '';
}

function normalizeRecoveryCode(value) {
  let normalized = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.startsWith('BG')) normalized = normalized.slice(2);
  return formatRecoveryCode(normalized);
}

function memberIds(user) {
  const list = Array.isArray(user && user.classIds) ? user.classIds.filter(Boolean) : [];
  if (user && user.classId && !list.includes(user.classId)) list.push(user.classId);
  return list;
}

function isBeijingTodayAfter(deadline) {
  return Boolean(deadline) && todayStr() > deadline;
}

// The original project ran on UTC+8 and compared YYYY-MM-DD strings in Beijing time.
function todayStr(ts = Date.now()) {
  return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function mean(values) {
  if (!values.length) return 0;
  return Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1));
}

function toUser(row) {
  if (!row) return null;
  return {
    ...row,
    _id: row.id,
    classIds: parseJson(row.classIds, []),
    verifiedTeacher: Boolean(row.verifiedTeacher),
  };
}

function toClass(row) {
  if (!row) return null;
  return {
    ...row,
    _id: row.id,
    timetable: parseJson(row.timetable, null),
    expectedCount: Number(row.expectedCount) || 0,
  };
}

function toHomework(row) {
  if (!row) return null;
  return { ...row, _id: row.id };
}

function toSubmission(row) {
  if (!row) return null;
  return {
    ...row,
    _id: row.id,
    images: parseJson(row.images, []),
    score: typeof row.score === 'number' ? row.score : null,
    late: Boolean(row.late),
  };
}

function toExam(row) {
  if (!row) return null;
  const parsedSubjects = parseJson(row.subjects, []);
  return {
    ...row,
    _id: row.id,
    subjects: Array.isArray(parsedSubjects) ? parsedSubjects : [],
    published: Boolean(row.published),
    fullScore: Number(row.fullScore) > 0 ? Number(row.fullScore) : 100,
  };
}

function toScore(row) {
  if (!row) return null;
  const scores = parseJson(row.scores, {});
  return {
    ...row,
    _id: row.id,
    scores: scores && typeof scores === 'object' && !Array.isArray(scores) ? scores : {},
  };
}

function toReview(row) {
  if (!row) return null;
  return { ...row, _id: row.id };
}

function toBroadcast(row) {
  if (!row) return null;
  return { ...row, _id: row.id };
}

function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = fn();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch (_) {
      // Ignore rollback errors and surface the original failure.
    }
    throw error;
  }
}

module.exports = {
  CODE_CHARS,
  id,
  nowMs,
  parseJson,
  clean,
  cleanSingleLine,
  randomCode,
  normalizeInviteCode,
  formatRecoveryCode,
  normalizeRecoveryCode,
  memberIds,
  isBeijingTodayAfter,
  todayStr,
  mean,
  toUser,
  toClass,
  toHomework,
  toSubmission,
  toExam,
  toScore,
  toReview,
  toBroadcast,
  withTransaction,
};

