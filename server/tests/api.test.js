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
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../app');

async function startServer(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'banguanguan-test-'));
  const app = createApp({
    dbPath: path.join(dir, 'test.sqlite'),
    uploadDir: path.join(dir, 'uploads'),
    requireTeacherApproval: false,
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  async function invoke(name, data = {}, token = '') {
    const response = await fetch(`${baseUrl}/api/invoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ name, data }),
    });
    return response.json();
  }

  async function newAccount(role, name, className = '') {
    const guest = await invoke('auth.guest');
    assert.equal(guest.ok, true);
    const registered = await invoke(
      'register',
      {
        role,
        name,
        className: className || (role === 'teacher' ? `${name}的班级` : `${name}所在班`),
        subject: role === 'teacher' ? '数学' : '',
        studentNo: role === 'student' ? '01' : '',
      },
      guest.token
    );
    assert.equal(registered.ok, true);
    return { ...guest, ...registered, token: guest.token, role };
  }

  return { app, baseUrl, invoke, newAccount, dir };
}

test('账号恢复码与身份规则', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const guest = await invoke('auth.guest');
  assert.match(guest.recoveryCode, /^BG-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(guest.user, null);

  const registered = await invoke(
    'register',
    { role: 'student', name: '陈同学', className: '高三(2)班', studentNo: '05' },
    guest.token
  );
  assert.equal(registered.ok, true);
  assert.equal(registered.role, 'student');

  const escalated = await invoke(
    'register',
    { role: 'teacher', name: '陈同学', className: '新班级' },
    guest.token
  );
  assert.equal(escalated.ok, true);
  assert.equal(escalated.role, 'student');
  assert.equal(escalated.user.className, '新班级');

  const patched = await invoke(
    'updateProfile',
    {
      name: '陈小雨',
      role: 'teacher',
      classId: 'hacked',
      openid: 'hacked',
      gender: '女',
      signature: '每天进步',
    },
    guest.token
  );
  assert.equal(patched.ok, true);
  assert.equal(patched.role, 'student');
  assert.equal(patched.user.role, 'student');
  assert.equal(patched.user.classId, '');
  assert.equal(patched.user.gender, '女');

  const restored = await invoke('loginWithCode', { recoveryCode: guest.recoveryCode });
  assert.equal(restored.ok, true);
  assert.equal(restored.user.name, '陈小雨');
  assert.ok(restored.token);
  const wrong = await invoke('loginWithCode', { recoveryCode: 'BG-AAAA-BBBB' });
  assert.equal(wrong.ok, false);

  const teacher = await newAccount('teacher', '李老师');
  assert.equal(teacher.role, 'teacher');
});

test('班级创建、学生入班、教师审核与多班切换', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const teacherA = await newAccount('teacher', '班主任A');
  const teacherB = await newAccount('teacher', '任课老师B');
  const student = await newAccount('student', '学生甲');

  const created = await invoke(
    'createClass',
    { name: '高三(2)班', grade: '高三', motto: '脚踏实地', studentCount: 42 },
    teacherA.token
  );
  assert.equal(created.ok, true);
  assert.match(created.inviteCode, /^[A-Z2-9]{6}$/);

  const joined = await invoke('joinClass', { inviteCode: created.inviteCode.toLowerCase() }, student.token);
  assert.equal(joined.ok, true);
  assert.equal(joined.classId, created.classId);

  const teacherView = await invoke('myClass', {}, teacherA.token);
  assert.equal(teacherView.isOwner, true);
  assert.equal(teacherView.students.length, 1);
  assert.equal(teacherView.class.inviteCode, created.inviteCode);
  assert.equal(teacherView.class.expectedCount, 42);

  const studentView = await invoke('myClass', {}, student.token);
  assert.equal(studentView.class.name, '高三(2)班');
  assert.equal(studentView.class.inviteCode, undefined);
  assert.equal(studentView.class.ownerOpenid, undefined);
  assert.equal(studentView.students.length, 0);

  const studentApply = await invoke('applyJoinClass', { inviteCode: created.inviteCode }, student.token);
  assert.equal(studentApply.ok, false);

  const applied = await invoke('applyJoinClass', { inviteCode: created.inviteCode }, teacherB.token);
  assert.equal(applied.ok, true);
  assert.equal(applied.pending, true);
  const beforeApproval = await invoke('myClass', {}, teacherB.token);
  assert.equal(beforeApproval.class, null);
  assert.equal(beforeApproval.pendingApply.classId, created.classId);
  const ownerPending = await invoke('myClass', {}, teacherA.token);
  assert.equal(ownerPending.pending.length, 1);
  assert.equal(ownerPending.pending[0].name, '任课老师B');

  const approved = await invoke('manageTeachers', { action: 'approve', openid: teacherB.openid }, teacherA.token);
  assert.equal(approved.ok, true);
  const afterApproval = await invoke('myClass', {}, teacherB.token);
  assert.equal(afterApproval.class.id, created.classId);
  assert.equal(afterApproval.teachers.length, 2);

  const deniedTransfer = await invoke('manageTeachers', { action: 'transfer', openid: teacherA.openid }, teacherB.token);
  assert.equal(deniedTransfer.ok, false);
  const transferred = await invoke('manageTeachers', { action: 'transfer', openid: teacherB.openid }, teacherA.token);
  assert.equal(transferred.ok, true);
  assert.equal((await invoke('myClass', {}, teacherA.token)).isOwner, false);
  assert.equal((await invoke('myClass', {}, teacherB.token)).isOwner, true);

  const second = await invoke('createClass', { name: '高一(1)班', grade: '高一' }, teacherA.token);
  assert.equal(second.ok, true);
  const multi = await invoke('myClass', {}, teacherA.token);
  assert.equal(multi.classes.length, 2);
  assert.equal(multi.classId === second.classId, false);
  const switched = await invoke('switchClass', { classId: created.classId }, teacherA.token);
  assert.equal(switched.ok, true);
  assert.equal((await invoke('myClass', {}, teacherA.token)).class.id, created.classId);
  const forbiddenSwitch = await invoke('switchClass', { classId: second.classId }, student.token);
  assert.equal(forbiddenSwitch.ok, false);

  const removed = await invoke('manageTeachers', { action: 'remove', openid: teacherA.openid }, teacherB.token);
  assert.equal(removed.ok, true);
  assert.equal((await invoke('myClass', {}, teacherA.token)).class.id, second.classId);
});

test('作业布置、迟交判定、批改、详情与撤回', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const teacher = await newAccount('teacher', '王老师');
  const student = await newAccount('student', '张同学');
  const outsider = await newAccount('student', '外班同学');
  const cls = await invoke('createClass', { name: '高二(1)班', grade: '高二' }, teacher.token);
  await invoke('joinClass', { inviteCode: cls.inviteCode }, student.token);

  const denied = await invoke('assignHomework', { subject: '数学', title: '无权作业' }, student.token);
  assert.equal(denied.ok, false);
  const created = await invoke(
    'assignHomework',
    { subject: '数学', title: '函数练习', content: '完成第 1–10 题', deadline: '2020-01-01' },
    teacher.token
  );
  assert.equal(created.ok, true);

  const before = await invoke('listHomework', {}, teacher.token);
  assert.equal(before.list[0].done, 0);
  assert.equal(before.list[0].total, 1);

  const deniedSubmit = await invoke('submitHomework', { homeworkId: created.id, content: 'x' }, outsider.token);
  assert.equal(deniedSubmit.ok, false);
  const submitted = await invoke(
    'submitHomework',
    { homeworkId: created.id, content: '答案', images: ['/uploads/a.jpg', 'https://evil.test/x.png', '/uploads/b.jpg'] },
    student.token
  );
  assert.equal(submitted.ok, true);
  assert.equal(submitted.late, true);

  const studentList = await invoke('listHomework', {}, student.token);
  assert.equal(studentList.list[0].myStatus, '已提交');
  assert.equal(studentList.list[0].myLate, true);
  assert.equal(studentList.list[0].myImages.length, 2);
  assert.equal(studentList.list[0].teacherOpenid, undefined);

  const graded = await invoke(
    'gradeHomework',
    { homeworkId: created.id, studentOpenid: student.openid, score: 88, comment: '完成得很好' },
    teacher.token
  );
  assert.equal(graded.ok, true);
  const invalidGrade = await invoke(
    'gradeHomework',
    { homeworkId: created.id, studentOpenid: student.openid, score: 120, comment: '' },
    teacher.token
  );
  assert.equal(invalidGrade.ok, false);

  const afterSubmit = await invoke('listHomework', {}, student.token);
  assert.equal(afterSubmit.list[0].myScore, 88);
  assert.equal(afterSubmit.list[0].myComment, '完成得很好');
  const detail = await invoke('listHomework', { homeworkId: created.id }, teacher.token);
  assert.equal(detail.detail, true);
  assert.equal(detail.doneCount, 1);
  assert.equal(detail.lateCount, 1);
  assert.equal(detail.done[0].graded, true);
  assert.deepEqual(detail.missing, []);

  // Editing a late submission later must keep the original late flag.
  const resubmitted = await invoke(
    'submitHomework',
    { homeworkId: created.id, content: '修订后的答案', images: [] },
    student.token
  );
  assert.equal(resubmitted.ok, true);
  assert.equal(resubmitted.late, true);
  const clearedGrade = await invoke(
    'gradeHomework',
    { homeworkId: created.id, studentOpenid: student.openid, score: null, comment: '' },
    teacher.token
  );
  assert.equal(clearedGrade.ok, true);
  assert.equal(clearedGrade.score, null);
  const clearedDetail = await invoke('listHomework', { homeworkId: created.id }, teacher.token);
  assert.equal(clearedDetail.done[0].late, true);
  assert.equal(clearedDetail.done[0].graded, false);
  assert.equal(clearedDetail.done[0].content, '修订后的答案');

  const profile = await invoke('studentProfile', { openid: student.openid }, teacher.token);
  assert.equal(profile.ok, true);
  assert.equal(profile.homework.total, 1);
  assert.equal(profile.homework.done, 1);
  assert.equal(profile.homework.late, 1);
  assert.equal(profile.homework.graded, 0);
  assert.equal(profile.homework.avgScore, null);
  const outsiderProfile = await invoke('studentProfile', { openid: outsider.openid }, teacher.token);
  assert.equal(outsiderProfile.ok, false);

  const deleted = await invoke('deleteHomework', { homeworkId: created.id }, teacher.token);
  assert.equal(deleted.ok, true);
  assert.equal(deleted.submissionsRemoved, 1);
  assert.equal((await invoke('listHomework', {}, teacher.token)).list.length, 0);
  assert.equal((await invoke('listHomework', {}, student.token)).list.length, 0);
});

test('考试、满分制、发布隔离、成绩统计与删除保护', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const teacher = await newAccount('teacher', '数学老师');
  const otherTeacher = await newAccount('teacher', '外班老师');
  const student1 = await newAccount('student', '学生一');
  const student2 = await newAccount('student', '学生二');
  const cls = await invoke('createClass', { name: '高一(3)班', grade: '高一' }, teacher.token);
  await invoke('joinClass', { inviteCode: cls.inviteCode }, student1.token);
  await invoke('joinClass', { inviteCode: cls.inviteCode }, student2.token);
  await invoke('createClass', { name: '外班', grade: '高一' }, otherTeacher.token);

  const deniedCreate = await invoke('createExam', { name: '学生考试' }, student1.token);
  assert.equal(deniedCreate.ok, false);
  const exam = await invoke(
    'createExam',
    { name: '期中考试', subjects: ['语文', '数学', '数学', '坏.科目'], fullScore: 150 },
    teacher.token
  );
  assert.equal(exam.ok, true);

  const loaded = await invoke('getExamScores', { examId: exam.examId }, teacher.token);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.exam.fullScore, 150);
  assert.deepEqual(loaded.exam.subjects, ['语文', '数学']);
  assert.equal(loaded.students.length, 2);
  const deniedLoad = await invoke('getExamScores', { examId: exam.examId }, student1.token);
  assert.equal(deniedLoad.ok, false);

  const saved = await invoke(
    'inputScores',
    {
      examId: exam.examId,
      subject: '语文',
      items: [
        { openid: student1.openid, score: 120 },
        { openid: student2.openid, score: 90 },
        { openid: otherTeacher.openid, score: 100 },
        { openid: student2.openid, score: 200 },
      ],
    },
    teacher.token
  );
  assert.equal(saved.ok, true);
  assert.equal(saved.saved, 2);
  assert.equal(saved.skipped, 1);
  await invoke(
    'inputScores',
    {
      examId: exam.examId,
      subject: '数学',
      items: [
        { openid: student1.openid, score: 135 },
        { openid: student2.openid, score: 90 },
      ],
    },
    teacher.token
  );

  const hiddenBeforePublish = await invoke('myScores', {}, student1.token);
  assert.equal(hiddenBeforePublish.hasExam, false);
  const deniedPublish = await invoke('setExamPublished', { examId: exam.examId, published: true }, student1.token);
  assert.equal(deniedPublish.ok, false);
  const published = await invoke('setExamPublished', { examId: exam.examId, published: true }, teacher.token);
  assert.equal(published.ok, true);

  const mine = await invoke('myScores', {}, student1.token);
  assert.equal(mine.hasExam, true);
  assert.equal(mine.fullScore, 150);
  assert.equal(mine.total, 255);
  assert.equal(mine.avg, 127.5);
  assert.equal(mine.rank, 1);
  assert.equal(mine.rows[0].classAvg, 105);

  const stats = await invoke('classStats', {}, teacher.token);
  assert.equal(stats.hasData, true);
  assert.equal(stats.overview.studentCount, 2);
  assert.equal(stats.overview.avgScore, 108.8);
  assert.equal(stats.fullScore, 150);
  assert.equal(stats.excellentLine, 135);
  assert.equal(stats.passLine, 90);
  assert.equal(stats.overview.excellentRate, 0);
  assert.equal(stats.overview.passRate, 100);
  assert.deepEqual(stats.radar.labels, ['语文', '数学']);
  const deniedStats = await invoke('classStats', {}, student1.token);
  assert.equal(deniedStats.ok, false);

  const deniedDeleteOther = await invoke('deleteExam', { examId: exam.examId }, otherTeacher.token);
  assert.equal(deniedDeleteOther.ok, false);
  const deniedDeleteScored = await invoke('deleteExam', { examId: exam.examId }, teacher.token);
  assert.equal(deniedDeleteScored.ok, false);

  const cleared = await invoke(
    'inputScores',
    {
      examId: exam.examId,
      subject: '语文',
      items: [
        { openid: student1.openid, score: null },
        { openid: student2.openid, score: '' },
      ],
    },
    teacher.token
  );
  assert.equal(cleared.cleared, 2);
  const afterClear = await invoke('myScores', {}, student1.token);
  assert.equal(afterClear.rows.length, 1);
  assert.equal(afterClear.total, 135);

  await invoke('setExamPublished', { examId: exam.examId, published: false }, teacher.token);
  const emptyExam = await invoke('createExam', { name: '空考试', fullScore: 100 }, teacher.token);
  const deleted = await invoke('deleteExam', { examId: emptyExam.examId }, teacher.token);
  assert.equal(deleted.ok, true);

  const clearedMath = await invoke(
    'inputScores',
    { examId: exam.examId, subject: '数学', items: [{ openid: student1.openid, score: null }, { openid: student2.openid, score: null }] },
    teacher.token
  );
  assert.equal(clearedMath.cleared, 2);
  const exams = await invoke('listExams', {}, teacher.token);
  assert.equal(exams.list[0].hasScores, false);
  assert.equal(exams.list[0].scoreCount, 0);
  const deletedScored = await invoke('deleteExam', { examId: exam.examId }, teacher.token);
  assert.equal(deletedScored.ok, true);
});

test('教师点评、学生回复权限与老师回复回流', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const teacher = await newAccount('teacher', '语文老师');
  const student = await newAccount('student', '小明');
  const other = await newAccount('student', '小红');
  const cls = await invoke('createClass', { name: '高一(2)班', grade: '高一' }, teacher.token);
  await invoke('joinClass', { inviteCode: cls.inviteCode }, student.token);
  await invoke('joinClass', { inviteCode: cls.inviteCode }, other.token);

  const denied = await invoke('addReview', { studentOpenid: student.openid, type: '表扬', content: '假点评' }, student.token);
  assert.equal(denied.ok, false);
  const added = await invoke(
    'addReview',
    { studentOpenid: student.openid, type: '进步', content: '这次作文进步很大' },
    teacher.token
  );
  assert.equal(added.ok, true);

  const studentList = await invoke('listReviews', {}, student.token);
  assert.equal(studentList.list.length, 1);
  assert.equal(studentList.list[0].teacherName, '语文老师');
  assert.equal(studentList.list[0].subject, '数学');
  const deniedReply = await invoke('replyReview', { reviewId: added.id, content: '冒名回复' }, other.token);
  assert.equal(deniedReply.ok, false);
  const replied = await invoke('replyReview', { reviewId: added.id, content: '谢谢老师！' }, student.token);
  assert.equal(replied.ok, true);
  const tooLong = await invoke('replyReview', { reviewId: added.id, content: '字'.repeat(201) }, student.token);
  assert.equal(tooLong.ok, false);

  const teacherList = await invoke('listReviews', {}, teacher.token);
  assert.equal(teacherList.list[0].reply, '谢谢老师！');
  assert.equal(teacherList.list[0].studentName, '小明');
});

test('邀请码错误限流与成功后清零', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const teacher = await newAccount('teacher', '陈老师');
  const guest = await invoke('auth.guest');
  const cls = await invoke('createClass', { name: '高三(1)班', grade: '高三' }, teacher.token);

  for (let i = 0; i < 5; i++) {
    const result = await invoke('getClassByCode', { inviteCode: 'WRONG1' }, guest.token);
    assert.equal(result.ok, false);
    assert.notEqual(result.code, 'RATE_LIMITED');
  }
  const blocked = await invoke('getClassByCode', { inviteCode: cls.inviteCode }, guest.token);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'RATE_LIMITED');

  const fresh = await invoke('auth.guest');
  const valid = await invoke('getClassByCode', { inviteCode: cls.inviteCode.toLowerCase() }, fresh.token);
  assert.equal(valid.ok, true);
  assert.equal(valid.classId, cls.classId);
});

test('广播按班级隔离、每分钟限流与设备语音兼容', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const teacherA = await newAccount('teacher', '广播老师A');
  const teacherB = await newAccount('teacher', '广播老师B');
  const clsA = await invoke('createClass', { name: '一班', grade: '高一' }, teacherA.token);
  const clsB = await invoke('createClass', { name: '二班', grade: '高一' }, teacherB.token);
  const screen = await invoke('auth.guest');

  const empty = await invoke('getBroadcast', { inviteCode: clsA.inviteCode }, screen.token);
  assert.equal(empty.ok, true);
  assert.equal(empty.broadcast, null);
  for (let i = 1; i <= 6; i++) {
    const sent = await invoke('sendBroadcast', { text: `通知 ${i}` }, teacherA.token);
    assert.equal(sent.ok, true);
  }
  const limited = await invoke('sendBroadcast', { text: '第七条' }, teacherA.token);
  assert.equal(limited.ok, false);
  assert.equal(limited.code, 'RATE_LIMITED');
  await invoke('sendBroadcast', { text: '二班通知' }, teacherB.token);

  const gotA = await invoke('getBroadcast', { inviteCode: clsA.inviteCode }, screen.token);
  assert.equal(gotA.className, '一班');
  assert.equal(gotA.broadcast.text, '通知 6');
  const gotB = await invoke('getBroadcast', { inviteCode: clsB.inviteCode }, screen.token);
  assert.equal(gotB.broadcast.text, '二班通知');
  const missing = await invoke('getBroadcast', {}, screen.token);
  assert.equal(missing.code, 'MISSING_INVITE_CODE');
  const invalid = await invoke('getBroadcast', { inviteCode: 'NOPE99' }, screen.token);
  assert.equal(invalid.code, 'INVALID_INVITE');

  const speech = await invoke('tts', { text: '请张三同学到办公室' }, screen.token);
  assert.equal(speech.ok, true);
  assert.equal(speech.useDeviceSpeech, true);
});

test('课程表按 5×8 规整并只允许老师保存', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const teacher = await newAccount('teacher', '课程老师');
  const student = await newAccount('student', '课程学生');
  const cls = await invoke('createClass', { name: '高一(4)班', grade: '高一' }, teacher.token);
  await invoke('joinClass', { inviteCode: cls.inviteCode }, student.token);

  const grid = Array.from({ length: 5 }, (_, day) =>
    Array.from({ length: 8 }, (_, period) => (day === 0 && period === 0 ? ' 语文\n提高班 ' : ''))
  );
  const saved = await invoke('saveTimetable', { grid }, teacher.token);
  assert.equal(saved.ok, true);
  const studentView = await invoke('myClass', {}, student.token);
  assert.equal(studentView.class.timetable.length, 5);
  assert.equal(studentView.class.timetable[0].length, 8);
  assert.equal(studentView.class.timetable[0][0], '语文 提高班');
  assert.equal(studentView.class.inviteCode, undefined);

  const denied = await invoke('saveTimetable', { grid }, student.token);
  assert.equal(denied.ok, false);
  const invalid = await invoke('saveTimetable', { grid: Array.from({ length: 6 }, () => []) }, teacher.token);
  assert.equal(invalid.ok, false);
});

test('退班审批、移出学生、解散空班与班主任约束', async (t) => {
  const { invoke, newAccount } = await startServer(t);
  const owner = await newAccount('teacher', '班主任');
  const teacher = await newAccount('teacher', '任课老师');
  const student = await newAccount('student', '退班学生');
  const cls = await invoke('createClass', { name: '高二(2)班', grade: '高二' }, owner.token);
  await invoke('joinClass', { inviteCode: cls.inviteCode }, student.token);
  await invoke('applyJoinClass', { inviteCode: cls.inviteCode }, teacher.token);
  await invoke('manageTeachers', { action: 'approve', openid: teacher.openid }, owner.token);

  const ownerLeave = await invoke('quitClass', { action: 'leave' }, owner.token);
  assert.equal(ownerLeave.ok, false);
  const teacherLeave = await invoke('quitClass', { action: 'leave' }, teacher.token);
  assert.equal(teacherLeave.ok, true);
  assert.equal((await invoke('myClass', {}, teacher.token)).class, null);

  const requested = await invoke('quitClass', { action: 'leave' }, student.token);
  assert.equal(requested.ok, true);
  assert.equal(requested.pending, true);
  assert.ok((await invoke('myClass', {}, student.token)).pendingQuit);
  assert.equal((await invoke('myClass', {}, owner.token)).quitRequests.length, 1);
  const cancelled = await invoke('quitClass', { action: 'cancel' }, student.token);
  assert.equal(cancelled.ok, true);
  assert.equal((await invoke('myClass', {}, student.token)).pendingQuit, null);

  await invoke('quitClass', { action: 'leave' }, student.token);
  const rejected = await invoke('quitClass', { action: 'rejectQuit', openid: student.openid }, owner.token);
  assert.equal(rejected.ok, true);
  assert.equal((await invoke('myClass', {}, student.token)).pendingQuit, null);
  assert.equal((await invoke('myClass', {}, student.token)).class.id, cls.classId);

  const kicked = await invoke('quitClass', { action: 'kick', openid: student.openid }, owner.token);
  assert.equal(kicked.ok, true);
  assert.equal((await invoke('myClass', {}, student.token)).class, null);

  await invoke('joinClass', { inviteCode: cls.inviteCode }, student.token);
  await invoke('quitClass', { action: 'leave' }, student.token);
  const approved = await invoke('quitClass', { action: 'approveQuit', openid: student.openid }, owner.token);
  assert.equal(approved.ok, true);
  assert.equal((await invoke('myClass', {}, student.token)).class, null);

  const hw = await invoke('assignHomework', { subject: '数学', title: '空班清理前作业' }, owner.token);
  const blockedByHomework = await invoke('quitClass', { action: 'dissolve' }, owner.token);
  assert.equal(blockedByHomework.ok, false);
  await invoke('deleteHomework', { homeworkId: hw.id }, owner.token);
  const dissolved = await invoke('quitClass', { action: 'dissolve' }, owner.token);
  assert.equal(dissolved.ok, true);
  assert.equal((await invoke('myClass', {}, owner.token)).class, null);
});

test('图片上传、静态访问与演示账号', async (t) => {
  const { app, baseUrl, invoke, newAccount } = await startServer(t);
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=',
    'base64'
  );
  const ok = await newAccount('student', '上传同学');
  const response = await fetch(`${baseUrl}/api/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ok.token}` },
    body: JSON.stringify({ mimeType: 'image/png', dataBase64: png.toString('base64') }),
  });
  const uploaded = await response.json();
  assert.equal(uploaded.ok, true);
  assert.match(uploaded.url, /^\/uploads\/[a-f0-9]+\.png$/);
  const fileResponse = await fetch(`${baseUrl}${uploaded.url}`);
  assert.equal(fileResponse.status, 200);
  assert.equal(fileResponse.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await fileResponse.arrayBuffer()), png);

  const noAuth = await fetch(`${baseUrl}/api/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mimeType: 'image/png', dataBase64: png.toString('base64') }),
  });
  assert.equal(noAuth.status, 401);

  const demoTeacher = await invoke('demo.login', { role: 'teacher' });
  assert.equal(demoTeacher.ok, true);
  assert.equal(demoTeacher.user.role, 'teacher');
  const demoStats = await invoke('classStats', {}, demoTeacher.token);
  assert.equal(demoStats.hasData, true);
  assert.equal(demoStats.overview.studentCount, 5);
  const demoScreen = await invoke('auth.guest');
  const broadcast = await invoke('getBroadcast', { inviteCode: 'DEMO26' }, demoScreen.token);
  assert.equal(broadcast.ok, true);
  assert.ok(broadcast.broadcast.text.includes('欢迎使用班管管'));

  const demoStudent = await invoke('demo.login', { role: 'student' });
  assert.equal(demoStudent.user.name, '陈小雨');
  const scores = await invoke('myScores', {}, demoStudent.token);
  assert.equal(scores.hasExam, true);
  assert.equal(scores.rows.length, 6);
  const homeworks = await invoke('listHomework', {}, demoStudent.token);
  assert.equal(homeworks.list.length, 3);
  const reviews = await invoke('listReviews', {}, demoStudent.token);
  assert.equal(reviews.list.length, 3);

  // Demo data must be recoverable even after the demo class was deleted.
  app.ctx.db.prepare('DELETE FROM classes WHERE id = ?').run('demo_class_gaosan2');
  const recovered = await invoke('demo.login', { role: 'teacher' });
  assert.equal(recovered.ok, true);
  const recoveredStats = await invoke('classStats', {}, recovered.token);
  assert.equal(recoveredStats.hasData, true);
});

