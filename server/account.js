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
  memberIds,
  toUser,
  toClass,
} = require('./helpers');

function getUserByOpenid(db, openid) {
  const row = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid);
  return toUser(row);
}

function register(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const existing = getUserByOpenid(ctx.db, auth.openid);
  const cleanName = clean(data.name, 50);
  if (!cleanName) return { ok: false, msg: '姓名不能为空' };
  const cleanClassName = clean(data.className, 100);
  const cleanSubject = clean(data.subject, 100);
  const cleanStudentNo = clean(data.studentNo, 100);
  const ts = nowMs();

  if (existing) {
    // Existing accounts never change role through register, preventing self-promotion.
    const finalRole = existing.role === 'student'
      ? 'student'
      : (existing.role === 'teacher' ? 'teacher' : 'teacher');
    const className = cleanClassName || existing.className;
    const subject = cleanSubject || existing.subject;
    const studentNo = cleanStudentNo || existing.studentNo;
    ctx.db.prepare(`
      UPDATE users SET role = ?, name = ?, className = ?, subject = ?, studentNo = ?, updatedAt = ?
      WHERE id = ?
    `).run(finalRole, cleanName, className, subject, studentNo, ts, existing.id);
    return {
      ok: true,
      userId: existing.id,
      role: finalRole,
      recoveryCode: auth.identity.recoveryCode,
      user: getUserByOpenid(ctx.db, auth.openid),
    };
  }

  const finalRole = data.role === 'student' ? 'student' : 'teacher';
  const userId = id('u');
  ctx.db.prepare(`
    INSERT INTO users (
      id, openid, role, name, className, subject, studentNo, classIds, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)
  `).run(
    userId,
    auth.openid,
    finalRole,
    cleanName,
    cleanClassName,
    cleanSubject,
    cleanStudentNo,
    ts,
    ts
  );
  return {
    ok: true,
    userId,
    role: finalRole,
    recoveryCode: auth.identity.recoveryCode,
    user: getUserByOpenid(ctx.db, auth.openid),
  };
}

const ROLE_FIELDS = {
  teacher: ['name', 'gender', 'title', 'subject', 'signature', 'className'],
  student: ['name', 'gender', 'studentNo', 'signature'],
};

function updateProfile(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const existing = getUserByOpenid(ctx.db, auth.openid);
  if (!existing) return { ok: false, msg: '未注册' };
  const role = existing.role === 'student' ? 'student' : 'teacher';
  const name = clean(data.name, 200);
  if (!name) return { ok: false, msg: '姓名不能为空' };

  const has = (key) => Object.prototype.hasOwnProperty.call(data || {}, key);
  const allowed = ROLE_FIELDS[role] || ROLE_FIELDS.student;
  const patch = {};
  allowed.forEach((key) => {
    if (!has(key)) return;
    patch[key] = key === 'name' ? name : clean(data[key], 200);
  });
  patch.name = name;

  const columns = Object.keys(patch);
  const assignments = columns.map((column) => `${column} = ?`).join(', ');
  const values = columns.map((column) => patch[column]);
  ctx.db.prepare(`UPDATE users SET ${assignments}, updatedAt = ? WHERE id = ?`).run(
    ...values,
    nowMs(),
    existing.id
  );

  const newClassName = clean(data.className, 200);
  if (role === 'teacher' && newClassName && existing.classId && newClassName !== existing.className) {
    ctx.db.prepare('UPDATE classes SET name = ?, updatedAt = ? WHERE id = ?').run(
      newClassName,
      nowMs(),
      existing.classId
    );
  }

  const updated = getUserByOpenid(ctx.db, auth.openid);
  return {
    ok: true,
    role,
    name: updated.name || '',
    className: updated.className || '',
    user: updated,
  };
}

function myClass(ctx, auth) {
  if (!auth) return { ok: false, msg: '未登录' };
  const db = ctx.db;
  const user = getUserByOpenid(db, auth.openid);
  if (!user) {
    return {
      ok: true,
      user: null,
      class: null,
      students: [],
      teachers: [],
      pending: [],
      classes: [],
      pendingApply: null,
      pendingQuit: null,
      quitRequests: [],
      isOwner: false,
    };
  }

  let cls = null;
  let students = [];
  let teachers = [];
  let pending = [];
  let classes = [];
  let pendingApply = null;
  let pendingQuit = null;
  let quitRequests = [];
  let isOwner = false;

  // Backfill classIds for legacy teacher rows that only have classId.
  if (user.role === 'teacher' && !Array.isArray(user.classIds) && user.classId) {
    user.classIds = [user.classId];
    db.prepare('UPDATE users SET classIds = ? WHERE id = ?').run(JSON.stringify(user.classIds), user.id);
  }

  if (user.role === 'teacher' && user.applyClassId) {
    const pendingClass = db.prepare('SELECT * FROM classes WHERE id = ?').get(user.applyClassId);
    if (pendingClass) {
      pendingApply = {
        classId: user.applyClassId,
        className: pendingClass.name || user.applyClassName || '',
        ts: user.applyTs || 0,
      };
    } else {
      db.prepare("UPDATE users SET applyClassId = '', applyClassName = '', applyTs = 0 WHERE id = ?").run(user.id);
      user.applyClassId = '';
      user.applyClassName = '';
      user.applyTs = 0;
    }
  }

  if (user.classId) {
    const classRow = db.prepare('SELECT * FROM classes WHERE id = ?').get(user.classId);
    if (classRow) {
      cls = toClass(classRow);
      if (user.role !== 'teacher') {
        delete cls.inviteCode;
        delete cls.ownerOpenid;
      }

      if (user.role === 'teacher') {
        isOwner = cls.ownerOpenid === auth.openid;
        const teacherRows = db.prepare("SELECT * FROM users WHERE role = 'teacher' ORDER BY createdAt ASC").all();
        const seen = new Set();
        teachers = teacherRows
          .filter((row) => {
            const candidate = toUser(row);
            return candidate.openid && (candidate.classId === user.classId || memberIds(candidate).includes(user.classId));
          })
          .filter((row) => {
            if (!row.openid || seen.has(row.openid)) return false;
            seen.add(row.openid);
            return true;
          })
          .map((row) => ({
            openid: row.openid,
            name: row.name || '未设置姓名',
            subject: row.subject || '',
            isOwner: row.openid === cls.ownerOpenid,
            isMe: row.openid === auth.openid,
          }))
          .sort((a, b) => Number(b.isOwner) - Number(a.isOwner));

        if (isOwner) {
          pending = db
            .prepare("SELECT * FROM users WHERE role = 'teacher' AND applyClassId = ? LIMIT 100")
            .all(user.classId)
            .map((row) => ({
              openid: row.openid,
              name: row.name || '未设置姓名',
              subject: row.subject || '',
              ts: row.applyTs || 0,
            }));

          quitRequests = db
            .prepare("SELECT * FROM users WHERE role = 'student' AND quitClassId = ? LIMIT 100")
            .all(user.classId)
            .map((row) => ({
              openid: row.openid,
              name: row.name || '未设置姓名',
              no: row.studentNo || '',
              ts: row.quitTs || 0,
            }));
        }

        const ids = memberIds(user).slice(0, 20);
        for (const classId of ids) {
          const item = db.prepare('SELECT * FROM classes WHERE id = ?').get(classId);
          if (!item) continue;
          classes.push({
            id: classId,
            name: item.name || '未命名班级',
            isOwner: item.ownerOpenid === auth.openid,
            active: classId === user.classId,
          });
        }

        students = db
          .prepare("SELECT * FROM users WHERE classId = ? AND role = 'student' ORDER BY studentNo ASC, name ASC, createdAt ASC")
          .all(user.classId)
          .map(toUser);
      }
    } else {
      const nextIds = memberIds(user).filter((item) => item !== user.classId);
      db.prepare("UPDATE users SET classId = '', className = '', classIds = ? WHERE id = ?").run(
        JSON.stringify(nextIds),
        user.id
      );
      user.classId = '';
      user.className = '';
      user.classIds = nextIds;
    }
  }

  if (user.role === 'student' && user.quitClassId) {
    pendingQuit = {
      classId: user.quitClassId,
      className: user.quitClassName || (cls && cls.name) || '',
      ts: user.quitTs || 0,
    };
  }

  return {
    ok: true,
    user,
    class: cls,
    students,
    teachers,
    pending,
    classes,
    pendingApply,
    pendingQuit,
    quitRequests,
    isOwner,
  };
}

module.exports = { register, updateProfile, myClass, getUserByOpenid };

