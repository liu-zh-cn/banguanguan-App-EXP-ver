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
const {
  id,
  nowMs,
  clean,
  todayStr,
  mean,
  toUser,
  toExam,
  toScore,
} = require('./helpers');
const { getUserByOpenid } = require('./account');

const DEFAULT_SUBJECTS = ['语文', '数学', '英语', '物理', '化学', '生物'];
const CACHE_MS = 30 * 1000;

function emptyStats(studentCount = 0) {
  return {
    ok: true,
    hasData: false,
    overview: { studentCount, avgScore: '—', excellentRate: '—', passRate: '—' },
    subjectAvg: { labels: [], values: [], max: 100 },
    trend: { labels: [], values: [] },
    dist: { items: [] },
    radar: { labels: [], values: [], max: 100 },
    fullScore: 100,
    excellentLine: 90,
    passLine: 60,
    goodLine: 80,
    studentLatest: {},
  };
}

function createExam(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const name = clean(data.name, 50);
  if (!name) return { ok: false, msg: '考试名称不能为空' };
  let fullScore = 100;
  if (data.fullScore !== undefined && data.fullScore !== null && data.fullScore !== '') {
    const rawFull = Math.round(Number(data.fullScore));
    if (!(rawFull > 0 && rawFull <= 1000)) return { ok: false, msg: '试卷满分必须是 1~1000 的数字' };
    fullScore = rawFull;
  }
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可新建考试' };
  if (!user.classId) return { ok: false, msg: '请先创建班级' };

  let subjects = (Array.isArray(data.subjects) ? data.subjects : [])
    .map((item) => String(item).trim())
    .filter((item) => item && !item.includes('.') && !item.includes('$'));
  subjects = subjects.filter((item, index) => subjects.indexOf(item) === index).slice(0, 12);
  if (!subjects.length) subjects = DEFAULT_SUBJECTS.slice();

  const examId = id('ex');
  const ts = nowMs();
  ctx.db.prepare(`
    INSERT INTO exams (
      id, classId, className, name, date, subjects, fullScore, published, teacherOpenid, ts, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
  `).run(
    examId,
    user.classId,
    user.className || '',
    name,
    todayStr(),
    JSON.stringify(subjects),
    fullScore,
    auth.openid,
    ts,
    ts,
    ts
  );
  ctx.invalidateStats(user.classId);
  return { ok: true, examId };
}

function deleteExam(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const examId = String(data.examId || '');
  if (!examId) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可删除考试' };
  if (!user.classId) return { ok: false, msg: '请先选择班级' };
  const cls = ctx.db.prepare('SELECT * FROM classes WHERE id = ?').get(user.classId);
  if (!cls) return { ok: false, msg: '班级不存在' };
  if (cls.ownerOpenid !== auth.openid) return { ok: false, msg: '仅班主任可删除考试' };
  const examRow = ctx.db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!examRow) return { ok: false, msg: '考试不存在' };
  if (examRow.classId !== user.classId) return { ok: false, msg: '无权操作' };
  if (examRow.published) return { ok: false, msg: '已发布的考试不能删除，请先撤回发布' };
  const scoreRows = ctx.db.prepare('SELECT * FROM scores WHERE examId = ?').all(examId).map(toScore);
  const hasScores = scoreRows.some((row) => Object.values(row.scores || {}).some((value) => typeof value === 'number'));
  if (hasScores) return { ok: false, msg: '已有成绩，不能删除' };
  ctx.db.prepare('DELETE FROM scores WHERE examId = ?').run(examId);
  ctx.db.prepare('DELETE FROM exams WHERE id = ?').run(examId);
  ctx.invalidateStats(user.classId);
  return { ok: true };
}

function listExams(ctx, auth) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  const classId = user.classId || '';
  if (!classId) return { ok: true, list: [], role: user.role, truncated: false, isOwner: false };
  const isTeacher = user.role === 'teacher';
  let isOwner = false;
  if (isTeacher) {
    const cls = ctx.db.prepare('SELECT ownerOpenid FROM classes WHERE id = ?').get(classId);
    isOwner = Boolean(cls && cls.ownerOpenid === auth.openid);
  }
  const MAX_EXAMS = 500;
  const rows = ctx.db
    .prepare(`SELECT * FROM exams WHERE classId = ? ${isTeacher ? '' : 'AND published = 1'} ORDER BY ts DESC LIMIT 501`)
    .all(classId)
    .map(toExam);
  const truncated = rows.length > MAX_EXAMS;
  const exams = rows.slice(0, MAX_EXAMS);

  if (isTeacher && exams.length) {
    const rosterRows = ctx.db
      .prepare("SELECT openid FROM users WHERE classId = ? AND role = 'student'")
      .all(classId);
    const memberSet = new Set(rosterRows.map((row) => row.openid));
    const idSet = new Set(exams.map((exam) => exam.id));
    const scoreRows = ctx.db
      .prepare('SELECT * FROM scores WHERE examId IN (SELECT id FROM exams WHERE classId = ?)')
      .all(classId)
      .filter((row) => idSet.has(row.examId))
      .map(toScore);
    const totals = new Map();
    const byExam = new Map();
    scoreRows.forEach((doc) => {
      const values = Object.values(doc.scores || {}).filter((value) => typeof value === 'number');
      totals.set(doc.examId, (totals.get(doc.examId) || 0) + values.length);
      if (!memberSet.has(doc.studentOpenid)) return;
      if (!byExam.has(doc.examId)) byExam.set(doc.examId, []);
      byExam.get(doc.examId).push(doc);
    });
    exams.forEach((exam) => {
      let sum = 0;
      let count = 0;
      (byExam.get(exam.id) || []).forEach((doc) => {
        Object.values(doc.scores || {}).forEach((value) => {
          if (typeof value === 'number') {
            sum += value;
            count += 1;
          }
        });
      });
      exam.avg = count ? Number((sum / count).toFixed(1)) : 0;
      exam.scoreCount = count;
      exam.hasScores = (totals.get(exam.id) || 0) > 0;
    });
  }
  return { ok: true, list: exams, role: user.role, truncated, isOwner };
}

function getExamScores(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const examId = String(data.examId || '');
  if (!examId) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可查看班级成绩' };
  const examRow = ctx.db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!examRow) return { ok: false, msg: '考试不存在' };
  if (!user.classId || examRow.classId !== user.classId) return { ok: false, msg: '无权查看' };
  const exam = toExam(examRow);
  const students = ctx.db
    .prepare("SELECT * FROM users WHERE classId = ? AND role = 'student' ORDER BY studentNo ASC, name ASC, createdAt ASC")
    .all(user.classId)
    .map((row, index) => ({
      openid: row.openid,
      name: row.name || '未命名',
      no: row.studentNo || String(index + 1).padStart(2, '0'),
    }));
  const scores = {};
  ctx.db
    .prepare('SELECT * FROM scores WHERE examId = ?')
    .all(examId)
    .map(toScore)
    .forEach((row) => {
      scores[row.studentOpenid] = row.scores || {};
    });
  return {
    ok: true,
    exam: { name: exam.name, date: exam.date || '', fullScore: exam.fullScore, subjects: exam.subjects },
    students,
    scores,
  };
}

function inputScores(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const examId = String(data.examId || '');
  const subject = data.subject;
  const items = data.items;
  if (!examId || !subject || !Array.isArray(items)) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可录入成绩' };
  const examRow = ctx.db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!examRow) return { ok: false, msg: '考试不存在' };
  if (!user.classId || examRow.classId !== user.classId) return { ok: false, msg: '无权操作' };
  const exam = toExam(examRow);
  if (!exam.subjects.includes(subject)) return { ok: false, msg: `科目无效：${subject}` };
  const fullScore = exam.fullScore;

  const studentRows = ctx.db
    .prepare("SELECT openid, name FROM users WHERE classId = ? AND role = 'student'")
    .all(user.classId);
  const memberName = new Map(studentRows.map((row) => [row.openid, row.name || '']));
  const existingRows = ctx.db
    .prepare('SELECT * FROM scores WHERE examId = ?')
    .all(examId)
    .map(toScore);
  const byOpenid = new Map(existingRows.map((row) => [row.studentOpenid, row]));

  let saved = 0;
  let cleared = 0;
  let skipped = 0;
  const ts = nowMs();
  items.forEach((item) => {
    const openid = item && item.openid;
    if (!openid) return;
    if (!memberName.has(openid)) {
      skipped += 1;
      return;
    }
    let doc = byOpenid.get(openid);
    const raw = item.score;
    const empty = raw === null || raw === undefined || raw === '';
    if (empty) {
      if (!doc) return;
      delete doc.scores[subject];
      ctx.db.prepare('UPDATE scores SET scores = ?, updatedAt = ?, ts = ? WHERE id = ?').run(
        JSON.stringify(doc.scores),
        ts,
        ts,
        doc.id
      );
      cleared += 1;
      return;
    }
    const n = Number(raw);
    if (Number.isNaN(n) || n < 0 || n > fullScore) return;
    const name = String(memberName.get(openid) || (doc && doc.studentName) || '').trim();
    if (doc) {
      doc.scores[subject] = n;
      doc.studentName = name;
      ctx.db.prepare('UPDATE scores SET scores = ?, studentName = ?, updatedAt = ?, ts = ? WHERE id = ?').run(
        JSON.stringify(doc.scores),
        name,
        ts,
        ts,
        doc.id
      );
    } else {
      doc = {
        id: `${examId}_${openid}`,
        classId: user.classId,
        examId,
        studentOpenid: openid,
        studentName: name,
        scores: { [subject]: n },
        updatedAt: ts,
        ts,
      };
      ctx.db.prepare(`
        INSERT INTO scores (id, classId, examId, studentOpenid, studentName, scores, updatedAt, ts)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(doc.id, doc.classId, doc.examId, openid, name, JSON.stringify(doc.scores), ts, ts);
      byOpenid.set(openid, doc);
    }
    saved += 1;
  });
  if (saved || cleared) ctx.invalidateStats(user.classId);
  return { ok: true, saved, cleared, skipped };
}

function setExamPublished(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const examId = String(data.examId || '');
  if (!examId) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可发布成绩' };
  const examRow = ctx.db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!examRow) return { ok: false, msg: '考试不存在' };
  if (!user.classId || examRow.classId !== user.classId) return { ok: false, msg: '无权操作' };
  const published = Boolean(data.published);
  ctx.db.prepare('UPDATE exams SET published = ?, updatedAt = ? WHERE id = ?').run(published ? 1 : 0, nowMs(), examId);
  ctx.invalidateStats(user.classId);
  return { ok: true, published };
}

function myScores(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  const classId = user.classId || '';
  if (!classId) return { ok: true, hasExam: false, exams: [] };
  const rawRows = ctx.db
    .prepare('SELECT * FROM exams WHERE classId = ? AND published = 1 ORDER BY ts DESC LIMIT 201')
    .all(classId)
    .map(toExam);
  const truncated = rawRows.length > 200;
  const exams = rawRows.slice(0, 200).map((exam) => ({
    _id: exam.id,
    name: exam.name,
    date: exam.date || '',
    fullScore: exam.fullScore,
    subjects: exam.subjects,
  }));
  if (!exams.length) return { ok: true, hasExam: false, exams: [], truncated: false };

  const wantId = data.examId || '';
  const exam = exams.find((item) => item._id === wantId) || exams[0];
  const rosterRows = ctx.db
    .prepare("SELECT openid FROM users WHERE classId = ? AND role = 'student'")
    .all(classId);
  const memberSet = new Set(rosterRows.map((row) => row.openid).filter(Boolean));
  const docs = ctx.db
    .prepare('SELECT * FROM scores WHERE examId = ?')
    .all(exam._id)
    .map(toScore)
    .filter((doc) => memberSet.has(doc.studentOpenid) && doc.scores && typeof doc.scores === 'object');
  const my = docs.find((doc) => doc.studentOpenid === auth.openid);
  const myScoreMap = (my && my.scores) || {};

  const rows = [];
  let myTotal = 0;
  exam.subjects.forEach((subject) => {
    const mine = myScoreMap[subject];
    if (typeof mine !== 'number') return;
    const all = docs.map((doc) => doc.scores[subject]).filter((value) => typeof value === 'number');
    rows.push({
      subject,
      score: mine,
      classAvg: mean(all),
      classRank: all.filter((value) => value > mine).length + 1,
    });
    myTotal += mine;
  });
  const totals = docs
    .map((doc) => Object.values(doc.scores).filter((value) => typeof value === 'number'))
    .filter((values) => values.length)
    .map((values) => values.reduce((a, b) => a + b, 0));
  const rank = my ? totals.filter((total) => total > myTotal).length + 1 : 0;

  const history = [];
  exams.slice(0, 8).forEach((item) => {
    const doc = ctx.db
      .prepare('SELECT * FROM scores WHERE examId = ? AND studentOpenid = ?')
      .get(item._id, auth.openid);
    if (!doc) return;
    const scoreMap = JSON.parse(doc.scores || '{}');
    const values = Object.values(scoreMap).filter((value) => typeof value === 'number');
    if (!values.length) return;
    const sum = values.reduce((a, b) => a + b, 0);
    history.push({ name: item.name || '考试', avg: Number((sum / values.length).toFixed(1)) });
  });
  history.reverse();

  return {
    ok: true,
    hasExam: true,
    exams,
    examId: exam._id,
    examName: exam.name,
    date: exam.date,
    fullScore: exam.fullScore,
    truncated,
    rows,
    total: myTotal,
    avg: mean(rows.map((row) => row.score)),
    rank,
    history,
  };
}

function classStats(ctx, auth) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可查看班级数据' };
  const classId = user.classId || '';
  if (!classId) return emptyStats(0);
  const cached = ctx.statsCache.get(classId);
  if (cached && nowMs() - cached.ts < CACHE_MS) return cached.payload;

  const studentRows = ctx.db
    .prepare("SELECT openid FROM users WHERE classId = ? AND role = 'student'")
    .all(classId);
  const studentCount = studentRows.length;
  const currentStudents = new Set(studentRows.map((row) => row.openid).filter(Boolean));
  const examRows = ctx.db
    .prepare('SELECT * FROM exams WHERE classId = ? ORDER BY ts DESC LIMIT 50')
    .all(classId)
    .map(toExam)
    .reverse();
  if (!examRows.length) return emptyStats(studentCount);

  const examIds = examRows.map((exam) => exam.id);
  const placeholders = examIds.map(() => '?').join(',');
  const docs = ctx.db
    .prepare(`SELECT * FROM scores WHERE examId IN (${placeholders})`)
    .all(...examIds)
    .map(toScore)
    .filter((doc) => currentStudents.has(doc.studentOpenid));
  if (!docs.length) return emptyStats(studentCount);

  const byExam = new Map();
  docs.forEach((doc) => {
    if (!byExam.has(doc.examId)) byExam.set(doc.examId, []);
    byExam.get(doc.examId).push(doc);
  });
  const latest = examRows[examRows.length - 1];
  const latestDocs = byExam.get(latest.id) || [];
  const fullScore = latest.fullScore;
  const excellentLine = fullScore === 100 ? 90 : Math.round(fullScore * 0.9);
  const passLine = fullScore === 100 ? 60 : Math.round(fullScore * 0.6);
  const goodLine = Math.round(fullScore * 0.8);

  const studentLatest = {};
  latestDocs.forEach((doc) => {
    const values = Object.values(doc.scores || {}).filter((value) => typeof value === 'number');
    if (values.length) studentLatest[doc.studentOpenid] = mean(values);
  });
  const studentAvgs = Object.values(studentLatest);
  const allValues = [];
  latestDocs.forEach((doc) => {
    Object.values(doc.scores || {}).forEach((value) => {
      if (typeof value === 'number') allValues.push(value);
    });
  });
  const overview = {
    studentCount,
    avgScore: allValues.length ? mean(allValues) : '—',
    excellentRate: studentAvgs.length
      ? Math.round((studentAvgs.filter((value) => value >= excellentLine).length / studentAvgs.length) * 100)
      : '—',
    passRate: studentAvgs.length
      ? Math.round((studentAvgs.filter((value) => value >= passLine).length / studentAvgs.length) * 100)
      : '—',
  };

  const subjectAvg = { labels: [], values: [], max: fullScore };
  latest.subjects.forEach((subject) => {
    const values = latestDocs
      .map((doc) => doc.scores && doc.scores[subject])
      .filter((value) => typeof value === 'number');
    if (values.length) {
      subjectAvg.labels.push(subject);
      subjectAvg.values.push(mean(values));
    }
  });

  const trend = { labels: [], values: [] };
  examRows.forEach((exam) => {
    const values = [];
    (byExam.get(exam.id) || []).forEach((doc) => {
      Object.values(doc.scores || {}).forEach((value) => {
        if (typeof value === 'number') values.push(value);
      });
    });
    if (values.length) {
      trend.labels.push(exam.name);
      trend.values.push(mean(values));
    }
  });

  const dist = {
    items: [
      {
        name: `优秀(≥${excellentLine})`,
        value: studentAvgs.filter((value) => value >= excellentLine).length,
        color: '#5B7CFF',
      },
      {
        name: `良好(${goodLine}-${excellentLine - 1})`,
        value: studentAvgs.filter((value) => value >= goodLine && value < excellentLine).length,
        color: '#24C8A0',
      },
      {
        name: `及格(${passLine}-${goodLine - 1})`,
        value: studentAvgs.filter((value) => value >= passLine && value < goodLine).length,
        color: '#FFB020',
      },
      {
        name: `不及格(<${passLine})`,
        value: studentAvgs.filter((value) => value < passLine).length,
        color: '#FF5A5F',
      },
    ],
  };
  const result = {
    ok: true,
    hasData: true,
    overview,
    subjectAvg,
    trend,
    dist,
    radar: subjectAvg,
    fullScore,
    excellentLine,
    passLine,
    goodLine,
    studentLatest,
  };
  ctx.statsCache.set(classId, { ts: nowMs(), payload: result });
  return result;
}

module.exports = {
  createExam,
  deleteExam,
  listExams,
  getExamScores,
  inputScores,
  setExamPublished,
  myScores,
  classStats,
};

