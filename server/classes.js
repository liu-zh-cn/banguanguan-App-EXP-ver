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
  CODE_CHARS,
  id,
  nowMs,
  clean,
  cleanSingleLine,
  randomCode,
  normalizeInviteCode,
  memberIds,
  toClass,
  toUser,
  withTransaction,
} = require('./helpers');
const { getUserByOpenid } = require('./account');

const MAX_FAILS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_CLASSES = 10;

function guardKey(openid) {
  return `invite:${openid || 'anonymous'}`;
}

function guardAllowed(db, openid) {
  const rec = db.prepare('SELECT * FROM code_fails WHERE key = ?').get(guardKey(openid));
  if (!rec) return { ok: true };
  const remain = (rec.blockedUntil || 0) - nowMs();
  if (remain > 0) {
    return {
      ok: false,
      code: 'RATE_LIMITED',
      msg: `尝试次数过多，请 ${Math.max(1, Math.ceil(remain / 60000))} 分钟后再试`,
    };
  }
  return { ok: true };
}

function guardFailed(db, openid) {
  const key = guardKey(openid);
  const now = nowMs();
  const rec = db.prepare('SELECT * FROM code_fails WHERE key = ?').get(key);
  const count = (rec && rec.lastFail && now - rec.lastFail <= WINDOW_MS ? rec.count : 0) + 1;
  let nextCount = count;
  let blockedUntil = 0;
  if (count >= MAX_FAILS) {
    blockedUntil = now + BLOCK_MS;
    nextCount = 0;
  }
  db.prepare(`
    INSERT INTO code_fails (key, openid, count, lastFail, blockedUntil)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET openid = excluded.openid, count = excluded.count,
      lastFail = excluded.lastFail, blockedUntil = excluded.blockedUntil
  `).run(key, openid || '', nextCount, now, blockedUntil);
  return { blocked: Boolean(blockedUntil), blockedUntil };
}

function guardPassed(db, openid) {
  db.prepare('DELETE FROM code_fails WHERE key = ?').run(guardKey(openid));
}

function findClassByCode(db, code) {
  const row = db.prepare('SELECT * FROM classes WHERE inviteCode = ?').get(code);
  return toClass(row);
}

function uniqueInviteCode(db) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode(6, CODE_CHARS);
    if (!db.prepare('SELECT 1 AS found FROM classes WHERE inviteCode = ?').get(code)) return code;
  }
  throw new Error('invite-code-collision');
}

function classNameOf(db, classId) {
  if (!classId) return '';
  const row = db.prepare('SELECT name FROM classes WHERE id = ?').get(classId);
  return (row && row.name) || '';
}

function updateUserClass(ctx, user, classId, className, classIds) {
  ctx.db.prepare(`
    UPDATE users SET classId = ?, className = ?, classIds = ?, updatedAt = ? WHERE id = ?
  `).run(classId || '', className || '', JSON.stringify(classIds || []), nowMs(), user.id);
  if (classId) ctx.invalidateStats(classId);
  if (user.classId && user.classId !== classId) ctx.invalidateStats(user.classId);
}

function detachUser(ctx, user, classId) {
  const next = memberIds(user).filter((item) => item !== classId);
  const nextClassId = next[0] || '';
  const nextClassName = classNameOf(ctx.db, nextClassId);
  ctx.db.prepare(`
    UPDATE users SET classIds = ?, classId = ?, className = ?, updatedAt = ? WHERE id = ?
  `).run(
    JSON.stringify(next),
    user.classId === classId ? nextClassId : user.classId,
    user.classId === classId ? nextClassName : user.className,
    nowMs(),
    user.id
  );
  ctx.invalidateStats(classId);
  return nextClassId;
}

function createClass(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '请先注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可创建班级' };
  if (ctx.requireTeacherApproval && !user.verifiedTeacher) {
    return { ok: false, msg: '教师身份尚未审核，请联系管理员' };
  }

  const name = clean(data.name, 50);
  if (!name) return { ok: false, msg: '班级名称不能为空' };
  const grade = clean(data.grade, 100);
  const motto = clean(data.motto, 100);
  const ids = memberIds(user);
  if (ids.length >= MAX_CLASSES) return { ok: false, msg: `最多同时管理 ${MAX_CLASSES} 个班级` };

  let inviteCode;
  try {
    inviteCode = uniqueInviteCode(ctx.db);
  } catch (_) {
    return { ok: false, msg: '邀请码生成失败，请重试' };
  }

  const classId = id('c');
  const ts = nowMs();
  const expectedCount = Math.max(0, Math.floor(Number(data.studentCount) || 0));
  withTransaction(ctx.db, () => {
    ctx.db.prepare(`
      INSERT INTO classes (
        id, name, grade, motto, inviteCode, ownerOpenid, expectedCount, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(classId, name, grade, motto, inviteCode, auth.openid, expectedCount, ts, ts);
    ctx.db.prepare(`
      UPDATE users SET classId = ?, className = ?, classIds = ?, updatedAt = ? WHERE id = ?
    `).run(classId, name, JSON.stringify(ids.concat(classId)), ts, user.id);
  });
  ctx.invalidateStats(classId);
  return { ok: true, classId, inviteCode, name, classCount: ids.length + 1 };
}

function joinClass(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const code = normalizeInviteCode(data.inviteCode);
  if (!code) return { ok: false, msg: '请输入邀请码' };
  const gate = guardAllowed(ctx.db, auth.openid);
  if (!gate.ok) return gate;
  const cls = findClassByCode(ctx.db, code);
  if (!cls) {
    guardFailed(ctx.db, auth.openid);
    return { ok: false, msg: '邀请码无效' };
  }
  guardPassed(ctx.db, auth.openid);
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '请先注册' };
  if (user.role === 'teacher') {
    return { ok: false, msg: '老师请用「创建班级」页的申请加入，等班主任审核' };
  }
  if (user.classId === cls.id) return { ok: true, classId: cls.id, className: cls.name };
  updateUserClass(ctx, user, cls.id, cls.name, user.classIds || []);
  return { ok: true, classId: cls.id, className: cls.name };
}

function applyJoinClass(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const code = normalizeInviteCode(data.inviteCode);
  if (!code) return { ok: false, msg: '请输入邀请码' };
  const gate = guardAllowed(ctx.db, auth.openid);
  if (!gate.ok) return gate;
  const cls = findClassByCode(ctx.db, code);
  if (!cls) {
    guardFailed(ctx.db, auth.openid);
    return { ok: false, msg: '邀请码无效' };
  }
  guardPassed(ctx.db, auth.openid);
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '请先注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可申请加入班级' };
  const ids = memberIds(user);
  if (ids.includes(cls.id)) return { ok: false, msg: '你已在该班级中，无需重复申请' };
  if (cls.ownerOpenid === auth.openid) return { ok: false, msg: '你是该班班主任，无需申请' };
  if (ids.length >= MAX_CLASSES) {
    return { ok: false, msg: `最多加入 ${MAX_CLASSES} 个班级，请先退出其他班级` };
  }
  ctx.db.prepare(`
    UPDATE users SET applyClassId = ?, applyClassName = ?, applyTs = ?, updatedAt = ? WHERE id = ?
  `).run(cls.id, cls.name || '', nowMs(), nowMs(), user.id);
  return { ok: true, pending: true, classId: cls.id, className: cls.name || '' };
}

function manageTeachers(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const action = String(data.action || '');
  if (!['approve', 'reject', 'remove', 'transfer'].includes(action)) {
    return { ok: false, msg: '参数错误' };
  }
  const targetOpenid = String(data.openid || '');
  if (!targetOpenid) return { ok: false, msg: '参数错误' };
  if (targetOpenid === auth.openid) return { ok: false, msg: '不能对自己执行该操作' };

  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可操作' };
  const classId = user.classId || '';
  if (!classId) return { ok: false, msg: '请先选择班级' };
  const cls = ctx.db.prepare('SELECT * FROM classes WHERE id = ?').get(classId);
  if (!cls) return { ok: false, msg: '班级不存在' };
  if (cls.ownerOpenid !== auth.openid) return { ok: false, msg: '仅班主任可管理教师' };

  const target = getUserByOpenid(ctx.db, targetOpenid);
  if (!target) return { ok: false, msg: '该用户不存在' };
  const ids = memberIds(target);
  const isMember = ids.includes(classId);
  const ts = nowMs();

  if (action === 'approve') {
    if (target.role !== 'teacher') return { ok: false, msg: '对方不是老师账号' };
    if (target.applyClassId !== classId) return { ok: false, msg: '该申请已失效' };
    if (isMember) {
      ctx.db.prepare("UPDATE users SET applyClassId = '', applyClassName = '', applyTs = 0 WHERE id = ?").run(target.id);
      return { ok: true, msg: '对方已在本班' };
    }
    const nextClassId = target.classId || classId;
    const nextClassName = target.classId ? target.className : (cls.name || '');
    ctx.db.prepare(`
      UPDATE users SET classIds = ?, classId = ?, className = ?, applyClassId = '',
        applyClassName = '', applyTs = 0, updatedAt = ? WHERE id = ?
    `).run(JSON.stringify(ids.concat(classId)), nextClassId, nextClassName, ts, target.id);
    return { ok: true, msg: '已同意加入' };
  }

  if (action === 'reject') {
    if (target.applyClassId !== classId) return { ok: false, msg: '该申请已失效' };
    ctx.db.prepare("UPDATE users SET applyClassId = '', applyClassName = '', applyTs = 0 WHERE id = ?").run(target.id);
    return { ok: true, msg: '已拒绝申请' };
  }

  if (action === 'remove') {
    if (!isMember) return { ok: false, msg: '对方不在本班' };
    detachUser(ctx, target, classId);
    return { ok: true, msg: '已移出班级' };
  }

  if (!isMember) return { ok: false, msg: '对方不在本班，无法转让' };
  withTransaction(ctx.db, () => {
    ctx.db.prepare('UPDATE users SET classIds = ?, updatedAt = ? WHERE id = ?').run(
      JSON.stringify(ids),
      ts,
      target.id
    );
    ctx.db.prepare('UPDATE classes SET ownerOpenid = ?, updatedAt = ? WHERE id = ?').run(
      targetOpenid,
      ts,
      classId
    );
  });
  return { ok: true, msg: '已转让班主任' };
}

function switchClass(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const classId = String(data.classId || '');
  if (!classId) return { ok: false, msg: '参数错误' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可切换班级' };
  const ids = memberIds(user);
  if (!ids.includes(classId)) return { ok: false, msg: '你不在该班级中' };
  const cls = ctx.db.prepare('SELECT * FROM classes WHERE id = ?').get(classId);
  if (!cls) return { ok: false, msg: '班级不存在或已解散' };
  ctx.db.prepare("UPDATE users SET classId = ?, className = ?, classIds = ?, updatedAt = ? WHERE id = ?").run(
    classId,
    cls.name || '',
    JSON.stringify(ids),
    nowMs(),
    user.id
  );
  return { ok: true, classId, className: cls.name || '' };
}

function saveTimetable(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可编辑课程表' };
  if (!user.classId) return { ok: false, msg: '请先创建或加入班级' };
  const grid = normalizeTimetable(data.grid);
  if (!grid) return { ok: false, msg: '课程表格式错误' };
  const cls = ctx.db.prepare('SELECT * FROM classes WHERE id = ?').get(user.classId);
  if (!cls) return { ok: false, msg: '班级不存在或已解散' };
  const ts = nowMs();
  ctx.db.prepare('UPDATE classes SET timetable = ?, timetableTs = ?, timetableBy = ?, updatedAt = ? WHERE id = ?').run(
    JSON.stringify(grid),
    ts,
    auth.openid,
    ts,
    user.classId
  );
  return { ok: true, updatedAt: ts, className: cls.name || '' };
}

function normalizeTimetable(grid) {
  const DAYS = 5;
  const PERIODS = 8;
  if (!Array.isArray(grid) || grid.length > DAYS) return null;
  const out = [];
  for (let day = 0; day < DAYS; day++) {
    const source = Array.isArray(grid[day]) ? grid[day] : [];
    if (source.length > PERIODS) return null;
    const row = [];
    for (let period = 0; period < PERIODS; period++) {
      const value = typeof source[period] === 'string'
        ? source[period].replace(/[\r\n\t]/g, ' ').trim().slice(0, 10)
        : '';
      row.push(value);
    }
    out.push(row);
  }
  return out;
}

function quitClass(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const action = String(data.action || 'leave');
  if (!['leave', 'kick', 'dissolve', 'cancel', 'approveQuit', 'rejectQuit'].includes(action)) {
    return { ok: false, msg: '参数错误' };
  }
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };

  if (action === 'cancel') {
    if (!user.quitClassId) return { ok: false, msg: '没有待处理的退班申请' };
    ctx.db.prepare("UPDATE users SET quitClassId = '', quitClassName = '', quitTs = 0, updatedAt = ? WHERE id = ?").run(
      nowMs(),
      user.id
    );
    return { ok: true, msg: '已撤销退班申请' };
  }

  const classId = user.classId || '';
  if (!classId) return { ok: false, msg: '你当前没有加入任何班级' };
  const cls = ctx.db.prepare('SELECT * FROM classes WHERE id = ?').get(classId);

  if (action === 'leave') {
    if (!cls) {
      const next = memberIds(user).filter((item) => item !== classId);
      const nextClassId = next[0] || '';
      ctx.db.prepare('UPDATE users SET classId = ?, className = ?, classIds = ?, updatedAt = ? WHERE id = ?').run(
        nextClassId,
        classNameOf(ctx.db, nextClassId),
        JSON.stringify(next),
        nowMs(),
        user.id
      );
      return { ok: true, msg: '已退出（该班级已不存在）', classId: nextClassId };
    }
    if (cls.ownerOpenid === auth.openid) {
      return { ok: false, msg: '你是本班班主任，请先转让班主任或解散班级' };
    }
    if (user.role === 'student') {
      ctx.db.prepare('UPDATE users SET quitClassId = ?, quitClassName = ?, quitTs = ?, updatedAt = ? WHERE id = ?').run(
        classId,
        cls.name || '',
        nowMs(),
        nowMs(),
        user.id
      );
      return { ok: true, pending: true, msg: '已提交退班申请，等待老师同意' };
    }
    const nextClassId = detachUser(ctx, user, classId);
    return { ok: true, msg: '已退出班级', classId: nextClassId, className: classNameOf(ctx.db, nextClassId) };
  }

  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可执行该操作' };
  if (!cls) return { ok: false, msg: '班级不存在或已解散' };
  if (cls.ownerOpenid !== auth.openid) return { ok: false, msg: '仅班主任可执行该操作' };

  if (action === 'kick') {
    const targetOpenid = String(data.openid || '');
    if (!targetOpenid) return { ok: false, msg: '参数错误' };
    if (targetOpenid === auth.openid) return { ok: false, msg: '不能移除自己' };
    const target = getUserByOpenid(ctx.db, targetOpenid);
    if (!target) return { ok: false, msg: '该用户不存在' };
    if (target.role !== 'student') return { ok: false, msg: '只能移除学生' };
    if (!memberIds(target).includes(classId)) return { ok: false, msg: '该学生不在本班' };
    detachUser(ctx, target, classId);
    ctx.db.prepare("UPDATE users SET quitClassId = '', quitClassName = '', quitTs = 0 WHERE id = ?").run(target.id);
    return { ok: true, msg: `已把「${target.name || '该学生'}」移出班级` };
  }

  if (action === 'approveQuit' || action === 'rejectQuit') {
    const targetOpenid = String(data.openid || '');
    if (!targetOpenid) return { ok: false, msg: '参数错误' };
    const target = getUserByOpenid(ctx.db, targetOpenid);
    if (!target) return { ok: false, msg: '该用户不存在' };
    if (target.quitClassId !== classId) return { ok: false, msg: '该申请已失效' };
    if (action === 'rejectQuit') {
      ctx.db.prepare("UPDATE users SET quitClassId = '', quitClassName = '', quitTs = 0, updatedAt = ? WHERE id = ?").run(
        nowMs(),
        target.id
      );
      return { ok: true, msg: '已拒绝退班申请' };
    }
    detachUser(ctx, target, classId);
    ctx.db.prepare("UPDATE users SET quitClassId = '', quitClassName = '', quitTs = 0, updatedAt = ? WHERE id = ?").run(
      nowMs(),
      target.id
    );
    return { ok: true, msg: `已同意「${target.name || '该学生'}」退班` };
  }

  const studentCount = ctx.db
    .prepare("SELECT COUNT(*) AS total FROM users WHERE classId = ? AND role = 'student'")
    .get(classId).total;
  if (studentCount > 0) {
    return { ok: false, msg: `班上还有 ${studentCount} 名学生，请先移除后再解散` };
  }
  const teacherRows = ctx.db.prepare("SELECT * FROM users WHERE role = 'teacher'").all().map(toUser);
  const otherTeachers = teacherRows.filter(
    (row) => row.openid !== auth.openid && (row.classId === classId || memberIds(row).includes(classId))
  );
  if (otherTeachers.length > 0) {
    return { ok: false, msg: `班上还有 ${otherTeachers.length} 位老师，请先移出后再解散` };
  }
  const examCount = ctx.db.prepare('SELECT COUNT(*) AS total FROM exams WHERE classId = ?').get(classId).total;
  if (examCount > 0) {
    return { ok: false, msg: `还有 ${examCount} 场考试，请先在「发布成绩」里删除后再解散` };
  }
  const homeworkCount = ctx.db.prepare('SELECT COUNT(*) AS total FROM homeworks WHERE classId = ?').get(classId).total;
  if (homeworkCount > 0) {
    return { ok: false, msg: `还有 ${homeworkCount} 份作业，请先撤回后再解散` };
  }

  const ts = nowMs();
  withTransaction(ctx.db, () => {
    ctx.db.prepare("UPDATE users SET applyClassId = '', applyClassName = '', applyTs = 0 WHERE applyClassId = ?").run(classId);
    ctx.db.prepare("UPDATE users SET quitClassId = '', quitClassName = '', quitTs = 0 WHERE quitClassId = ?").run(classId);
    ctx.db.prepare('DELETE FROM classes WHERE id = ?').run(classId);
    detachUser(ctx, user, classId);
  });
  const nextClassId = memberIds(user).filter((item) => item !== classId)[0] || '';
  ctx.invalidateStats(classId);
  return {
    ok: true,
    msg: '班级已解散',
    classId: nextClassId,
    className: classNameOf(ctx.db, nextClassId),
    updatedAt: ts,
  };
}

function getClassByCode(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const code = normalizeInviteCode(data.inviteCode);
  if (!code) return { ok: false, msg: '请输入邀请码' };
  const gate = guardAllowed(ctx.db, auth.openid);
  if (!gate.ok) return gate;
  const cls = findClassByCode(ctx.db, code);
  if (!cls) {
    guardFailed(ctx.db, auth.openid);
    return { ok: false, msg: '邀请码无效，找不到班级' };
  }
  guardPassed(ctx.db, auth.openid);
  return { ok: true, classId: cls.id, className: cls.name };
}

module.exports = {
  createClass,
  joinClass,
  applyJoinClass,
  manageTeachers,
  switchClass,
  saveTimetable,
  quitClass,
  getClassByCode,
  normalizeTimetable,
  guardAllowed,
  guardFailed,
  guardPassed,
  MAX_CLASSES,
};

