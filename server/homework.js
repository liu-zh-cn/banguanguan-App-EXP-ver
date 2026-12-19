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
  cleanSingleLine,
  todayStr,
  isBeijingTodayAfter,
  mean,
  toUser,
  toHomework,
  toSubmission,
} = require('./helpers');
const { getUserByOpenid } = require('./account');

function assignHomework(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '请先注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可布置作业' };
  const title = clean(data.title, 100);
  if (!title) return { ok: false, msg: '请填写作业标题' };
  if (!user.classId) return { ok: false, msg: '请先创建班级' };
  const homeworkId = id('hw');
  const ts = nowMs();
  ctx.db.prepare(`
    INSERT INTO homeworks (id, classId, className, subject, title, content, deadline, teacherOpenid, ts, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    homeworkId,
    user.classId,
    user.className || '',
    clean(data.subject, 50),
    title,
    clean(data.content, 2000),
    clean(data.deadline, 30),
    auth.openid,
    ts,
    ts
  );
  return { ok: true, id: homeworkId };
}

function listHomework(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  const classId = user.classId || '';
  if (!classId) return { ok: true, role: user.role, list: [], total: 0, truncated: false };

  const detailId = data && data.homeworkId ? String(data.homeworkId) : '';
  if (detailId && user.role === 'teacher') {
    const hwRow = ctx.db.prepare('SELECT * FROM homeworks WHERE id = ?').get(detailId);
    if (!hwRow) return { ok: false, msg: '作业不存在' };
    if (hwRow.classId !== classId) return { ok: false, msg: '无权查看其它班级的作业' };

    const studentRows = ctx.db
      .prepare("SELECT * FROM users WHERE classId = ? AND role = 'student' ORDER BY studentNo ASC, name ASC, createdAt ASC")
      .all(classId)
      .map(toUser);
    const subRows = ctx.db
      .prepare("SELECT * FROM submissions WHERE homeworkId = ? AND status = '已提交'")
      .all(detailId)
      .map(toSubmission);
    const subMap = new Map(subRows.map((item) => [item.studentOpenid, item]));
    const missing = [];
    const done = [];
    studentRows.forEach((student) => {
      const sub = subMap.get(student.openid);
      const base = {
        openid: student.openid,
        name: student.name || '未命名',
        no: student.studentNo || '',
        late: Boolean(sub && sub.late),
      };
      if (sub) {
        done.push({
          ...base,
          content: sub.content || '',
          images: Array.isArray(sub.images) ? sub.images.slice(0, 3) : [],
          ts: sub.ts || 0,
          score: typeof sub.score === 'number' ? sub.score : null,
          comment: sub.comment || '',
          graded: Boolean(sub.gradedAt),
        });
      } else {
        missing.push(base);
      }
    });
    missing.sort((a, b) => String(a.no).localeCompare(String(b.no)) || a.name.localeCompare(b.name));

    return {
      ok: true,
      detail: true,
      homework: {
        id: hwRow.id,
        title: hwRow.title || '',
        subject: hwRow.subject || '',
        deadline: hwRow.deadline || '',
      },
      total: studentRows.length,
      doneCount: done.length,
      lateCount: done.filter((item) => item.late).length,
      missing,
      done,
    };
  }

  const MAX_HW = 500;
  const fetched = ctx.db
    .prepare('SELECT * FROM homeworks WHERE classId = ? ORDER BY ts DESC LIMIT 501')
    .all(classId)
    .map(toHomework);
  const truncated = fetched.length > MAX_HW;
  const homeworks = fetched.slice(0, MAX_HW);

  if (user.role === 'teacher') {
    const studentRows = ctx.db
      .prepare("SELECT openid FROM users WHERE classId = ? AND role = 'student'")
      .all(classId);
    const memberSet = new Set(studentRows.map((row) => row.openid));
    const subRows = ctx.db
      .prepare(`
        SELECT s.homeworkId, s.studentOpenid, s.late
        FROM submissions s
        INNER JOIN homeworks h ON h.id = s.homeworkId
        WHERE h.classId = ? AND s.status = '已提交'
      `)
      .all(classId);
    const counts = new Map();
    let matched = 0;
    subRows.forEach((row) => {
      if (!memberSet.has(row.studentOpenid)) return;
      const current = counts.get(row.homeworkId) || { done: 0, late: 0 };
      current.done += 1;
      if (row.late) current.late += 1;
      counts.set(row.homeworkId, current);
      matched += 1;
    });
    const list = homeworks.map((hw) => {
      const count = counts.get(hw.id) || { done: 0, late: 0 };
      return {
        ...hw,
        id: hw.id,
        done: count.done,
        late: count.late,
        total: memberSet.size,
      };
    });
    return { ok: true, role: 'teacher', list, total: memberSet.size, truncated, matched };
  }

  const myRows = ctx.db
    .prepare("SELECT * FROM submissions WHERE studentOpenid = ? AND status = '已提交'")
    .all(auth.openid)
    .map(toSubmission);
  const myMap = new Map(myRows.map((row) => [row.homeworkId, row]));
  const list = homeworks.map((hw) => {
    const mine = myMap.get(hw.id);
    const item = {
      ...hw,
      myStatus: mine ? mine.status : '待完成',
      myContent: mine ? mine.content : '',
      myImages: mine && Array.isArray(mine.images) ? mine.images.slice(0, 3) : [],
      myLate: Boolean(mine && mine.late),
      myScore: mine && typeof mine.score === 'number' ? mine.score : null,
      myComment: (mine && mine.comment) || '',
      expired: isBeijingTodayAfter(hw.deadline),
    };
    delete item.teacherOpenid;
    return item;
  });
  return { ok: true, role: 'student', list, truncated };
}

function submitHomework(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const homeworkId = String(data.homeworkId || '');
  if (!homeworkId) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'student') return { ok: false, msg: '仅学生可提交作业' };
  if (!user.classId) return { ok: false, msg: '请先加入班级' };

  const content = String(data.content == null ? '' : data.content).slice(0, 2000);
  const images = (Array.isArray(data.images) ? data.images : [])
    .filter((item) => typeof item === 'string' && item.startsWith('/uploads/'))
    .slice(0, 3);
  const hwRow = ctx.db.prepare('SELECT * FROM homeworks WHERE id = ?').get(homeworkId);
  if (!hwRow) return { ok: false, msg: '作业不存在' };
  if (hwRow.classId !== user.classId) return { ok: false, msg: '无权提交该作业' };

  const overdue = Boolean(hwRow.deadline) && todayStr() > hwRow.deadline;
  const existing = ctx.db
    .prepare('SELECT * FROM submissions WHERE homeworkId = ? AND studentOpenid = ?')
    .get(homeworkId, auth.openid);
  const late = existing ? Boolean(existing.late) : overdue;
  const ts = nowMs();
  if (existing) {
    ctx.db.prepare(`
      UPDATE submissions SET status = '已提交', content = ?, images = ?, late = ?,
        submittedAt = ?, ts = ? WHERE id = ?
    `).run(content, JSON.stringify(images), late ? 1 : 0, ts, ts, existing.id);
  } else {
    ctx.db.prepare(`
      INSERT INTO submissions (
        id, homeworkId, classId, studentOpenid, studentName, status, content, images,
        late, submittedAt, ts
      ) VALUES (?, ?, ?, ?, ?, '已提交', ?, ?, ?, ?, ?)
    `).run(
      `${homeworkId}_${auth.openid}`,
      homeworkId,
      user.classId,
      auth.openid,
      user.name || '',
      content,
      JSON.stringify(images),
      late ? 1 : 0,
      ts,
      ts
    );
  }
  return { ok: true, late };
}

function deleteHomework(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const homeworkId = clean(data.homeworkId, 100);
  if (!homeworkId) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可撤回作业' };
  const hw = ctx.db.prepare('SELECT * FROM homeworks WHERE id = ?').get(homeworkId);
  if (!hw) return { ok: false, msg: '作业不存在' };
  if (!user.classId || hw.classId !== user.classId) return { ok: false, msg: '无权操作' };
  const submissionsRemoved = ctx.db
    .prepare('SELECT COUNT(*) AS total FROM submissions WHERE homeworkId = ?')
    .get(homeworkId).total;
  ctx.db.prepare('DELETE FROM submissions WHERE homeworkId = ?').run(homeworkId);
  ctx.db.prepare('DELETE FROM homeworks WHERE id = ?').run(homeworkId);
  return { ok: true, submissionsRemoved };
}

function gradeHomework(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const homeworkId = String(data.homeworkId || '');
  const studentOpenid = String(data.studentOpenid || '');
  if (!homeworkId || !studentOpenid) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可批改作业' };
  if (!user.classId) return { ok: false, msg: '请先选择班级' };
  const hw = ctx.db.prepare('SELECT * FROM homeworks WHERE id = ?').get(homeworkId);
  if (!hw) return { ok: false, msg: '作业不存在' };
  if (hw.classId !== user.classId) return { ok: false, msg: '无权批改该作业' };
  const sub = ctx.db
    .prepare('SELECT * FROM submissions WHERE homeworkId = ? AND studentOpenid = ?')
    .get(homeworkId, studentOpenid);
  if (!sub) return { ok: false, msg: '该学生还没有提交' };

  const comment = String(data.comment == null ? '' : data.comment)
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 200);
  let score = data.score;
  const empty = score === null || score === undefined || score === '';
  if (empty) {
    score = null;
  } else {
    const n = Number(score);
    if (Number.isNaN(n) || n < 0 || n > 100) return { ok: false, msg: '分数需在 0–100 之间' };
    score = Math.round(n);
  }
  const ts = nowMs();
  const gradedAt = score === null && !comment ? 0 : ts;
  ctx.db.prepare(`
    UPDATE submissions SET score = ?, comment = ?, gradedAt = ?, gradedBy = ?, ts = ? WHERE id = ?
  `).run(score, comment, gradedAt, auth.openid, ts, sub.id);
  return { ok: true, score, comment, studentName: sub.studentName || '' };
}

function studentProfile(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const targetOpenid = String(data.openid || '');
  if (!targetOpenid) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可查看学生档案' };
  if (!user.classId) return { ok: false, msg: '请先选择班级' };
  const stu = getUserByOpenid(ctx.db, targetOpenid);
  if (!stu) return { ok: false, msg: '该学生不存在' };
  if (stu.role !== 'student' || stu.classId !== user.classId) return { ok: false, msg: '该学生不在本班' };

  const student = {
    openid: stu.openid,
    name: stu.name || '未注册姓名',
    no: stu.studentNo || '',
    gender: stu.gender || '',
    signature: stu.signature || '',
  };

  const examRows = ctx.db
    .prepare('SELECT * FROM exams WHERE classId = ? AND published = 1 ORDER BY ts DESC LIMIT 10')
    .all(user.classId)
    .reverse();
  const scores = ctx.db
    .prepare('SELECT * FROM scores WHERE studentOpenid = ? ORDER BY ts DESC LIMIT 200')
    .all(targetOpenid)
    .map((row) => ({ ...row, scores: JSON.parse(row.scores || '{}') }));
  const byExam = new Map(scores.map((item) => [item.examId, item]));
  const exams = [];
  examRows.forEach((examRow) => {
    const doc = byExam.get(examRow.id);
    if (!doc || !doc.scores) return;
    const values = Object.values(doc.scores).filter((value) => typeof value === 'number');
    if (!values.length) return;
    exams.push({
      examId: examRow.id,
      name: examRow.name || '考试',
      date: examRow.date || '',
      total: values.reduce((a, b) => a + b, 0),
      avg: mean(values),
      fullScore: Number(examRow.fullScore) > 0 ? Number(examRow.fullScore) : 100,
    });
  });

  const hwRows = ctx.db.prepare('SELECT id FROM homeworks WHERE classId = ?').all(user.classId);
  const hwIds = new Set(hwRows.map((row) => row.id));
  const subRows = ctx.db
    .prepare("SELECT * FROM submissions WHERE studentOpenid = ? AND status = '已提交'")
    .all(targetOpenid)
    .map(toSubmission);
  const mine = subRows.filter((row) => hwIds.has(row.homeworkId));
  const gradedScores = mine.map((row) => row.score).filter((value) => typeof value === 'number');
  const homework = {
    total: hwRows.length,
    done: mine.length,
    late: mine.filter((row) => row.late).length,
    graded: gradedScores.length,
    avgScore: gradedScores.length ? mean(gradedScores) : null,
  };

  const reviews = ctx.db
    .prepare('SELECT * FROM reviews WHERE studentOpenid = ? AND classId = ? ORDER BY ts DESC LIMIT 10')
    .all(targetOpenid, user.classId)
    .map((row) => ({
      type: row.type || '点评',
      content: row.content || '',
      ts: row.ts || 0,
      reply: row.reply || '',
    }));

  return { ok: true, student, exams, homework, reviews };
}

module.exports = {
  assignHomework,
  listHomework,
  submitHomework,
  deleteHomework,
  gradeHomework,
  studentProfile,
};

