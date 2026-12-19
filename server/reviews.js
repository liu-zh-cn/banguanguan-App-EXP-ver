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
  toUser,
  toReview,
} = require('./helpers');
const { getUserByOpenid } = require('./account');

const TYPES = ['表扬', '进步', '建议'];

function addReview(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const studentOpenid = String(data.studentOpenid || '');
  const content = String(data.content || '').trim().slice(0, 500);
  if (!studentOpenid) return { ok: false, msg: '参数错误' };
  if (!content) return { ok: false, msg: '点评内容不能为空' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可写点评' };
  if (!user.classId) return { ok: false, msg: '请先创建班级' };
  const stu = getUserByOpenid(ctx.db, studentOpenid);
  if (!stu || stu.role !== 'student' || stu.classId !== user.classId) {
    return { ok: false, msg: '该学生不在你的班级' };
  }
  const type = TYPES.includes(data.type) ? data.type : '表扬';
  const reviewId = id('rv');
  const ts = nowMs();
  ctx.db.prepare(`
    INSERT INTO reviews (
      id, classId, studentOpenid, studentName, teacherOpenid, teacherName,
      subject, type, content, reply, replyTs, ts, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, ?, ?)
  `).run(
    reviewId,
    user.classId,
    studentOpenid,
    stu.name || '',
    auth.openid,
    user.name || '老师',
    user.subject || '综合',
    type,
    content,
    ts,
    ts
  );
  return { ok: true, id: reviewId };
}

function listReviews(ctx, auth) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  const teacher = user.role === 'teacher';
  const raw = teacher
    ? ctx.db.prepare('SELECT * FROM reviews WHERE teacherOpenid = ? ORDER BY ts DESC LIMIT 501').all(auth.openid)
    : ctx.db.prepare('SELECT * FROM reviews WHERE studentOpenid = ? ORDER BY ts DESC LIMIT 501').all(auth.openid);
  const truncated = raw.length > 500;
  const list = raw.slice(0, 500).map(toReview).map((row) => ({
    _id: row.id,
    type: row.type,
    content: row.content,
    subject: row.subject,
    teacherName: row.teacherName,
    studentName: row.studentName,
    reply: row.reply || '',
    replyTs: row.replyTs || 0,
    ts: row.ts,
  }));
  return { ok: true, role: user.role, list, truncated };
}

function replyReview(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const reviewId = data.reviewId;
  const content = String(data.content || '').trim();
  if (!reviewId) return { ok: false, msg: '参数错误' };
  if (!content) return { ok: false, msg: '回复内容不能为空' };
  if (content.length > 200) return { ok: false, msg: '回复不能超过 200 字' };
  const row = ctx.db.prepare('SELECT * FROM reviews WHERE id = ?').get(String(reviewId));
  if (!row) return { ok: false, msg: '点评不存在' };
  if (row.studentOpenid !== auth.openid) return { ok: false, msg: '只能回复自己收到的点评' };
  const ts = nowMs();
  ctx.db.prepare('UPDATE reviews SET reply = ?, replyTs = ? WHERE id = ?').run(content, ts, row.id);
  return { ok: true, reply: content, replyTs: ts };
}

module.exports = { addReview, listReviews, replyReview };

