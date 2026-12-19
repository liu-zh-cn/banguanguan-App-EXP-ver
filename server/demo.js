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
  nowMs,
  todayStr,
  withTransaction,
} = require('./helpers');
const { createSession } = require('./auth');
const { getUserByOpenid } = require('./account');

const DEMO_CLASS_ID = 'demo_class_gaosan2';
const DEMO_TEACHER_OPENID = 'demo_teacher';
const DEMO_STUDENT_OPENID = 'demo_student';
const DEMO_INVITE_CODE = 'DEMO26';
const DEFAULT_SUBJECTS = ['语文', '数学', '英语', '物理', '化学', '生物'];

function dateOffset(days, base = nowMs()) {
  return todayStr(base + days * 24 * 3600 * 1000);
}

function ensureIdentity(db, openid, recoveryCode, ts) {
  db.prepare(`
    INSERT OR IGNORE INTO identities (openid, recoveryCode, createdAt) VALUES (?, ?, ?)
  `).run(openid, recoveryCode, ts);
}

function ensureDemoData(ctx) {
  const existing = ctx.db.prepare('SELECT id FROM classes WHERE id = ?').get(DEMO_CLASS_ID);
  if (existing) return false;

  const ts = nowMs();
  const oldTs = ts - 45 * 24 * 3600 * 1000;
  const students = [
    { openid: DEMO_STUDENT_OPENID, id: 'demo_student', name: '陈小雨', no: '01', gender: '女', signature: '每天进步一点点', code: 'BG-STUD-2026' },
    { openid: 'demo_student_02', id: 'demo_student_02', name: '林浩', no: '02', gender: '男', signature: '', code: 'BG-ST02-2026' },
    { openid: 'demo_student_03', id: 'demo_student_03', name: '周思涵', no: '03', gender: '女', signature: '', code: 'BG-ST03-2026' },
    { openid: 'demo_student_04', id: 'demo_student_04', name: '王一鸣', no: '04', gender: '男', signature: '', code: 'BG-ST04-2026' },
    { openid: 'demo_student_05', id: 'demo_student_05', name: '赵欣怡', no: '05', gender: '女', signature: '', code: 'BG-ST05-2026' },
  ];

  const timetable = [
    ['语文', '数学', '英语', '物理', '化学', '生物', '自习', '班会'],
    ['数学', '语文', '英语', '化学', '物理', '体育', '自习', '生物'],
    ['英语', '数学', '语文', '生物', '物理', '化学', '自习', '阅读'],
    ['物理', '语文', '数学', '英语', '化学', '生物', '班会', '自习'],
    ['化学', '数学', '英语', '语文', '物理', '体育', '社团', '自习'],
  ];

  withTransaction(ctx.db, () => {
    // If a demo class was dissolved or manually deleted, reset demo records before reseeding.
    ctx.db.prepare('DELETE FROM scores WHERE classId = ?').run(DEMO_CLASS_ID);
    ctx.db.prepare('DELETE FROM reviews WHERE classId = ?').run(DEMO_CLASS_ID);
    ctx.db.prepare('DELETE FROM broadcasts WHERE classId = ?').run(DEMO_CLASS_ID);
    ctx.db.prepare('DELETE FROM submissions WHERE classId = ?').run(DEMO_CLASS_ID);
    ctx.db.prepare('DELETE FROM homeworks WHERE classId = ?').run(DEMO_CLASS_ID);
    ctx.db.prepare('DELETE FROM exams WHERE classId = ?').run(DEMO_CLASS_ID);
    ctx.db
      .prepare("DELETE FROM users WHERE openid = ? OR openid = 'demo_student' OR openid LIKE 'demo_student_%'")
      .run(DEMO_TEACHER_OPENID);
    ctx.db.prepare('DELETE FROM classes WHERE id = ?').run(DEMO_CLASS_ID);

    ensureIdentity(ctx.db, DEMO_TEACHER_OPENID, 'BG-DEMO-2026', oldTs);
    students.forEach((student) => ensureIdentity(ctx.db, student.openid, student.code, oldTs));

    ctx.db.prepare(`
      INSERT INTO classes (
        id, name, grade, motto, inviteCode, ownerOpenid, expectedCount, timetable,
        timetableTs, timetableBy, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      DEMO_CLASS_ID,
      '高三(2)班',
      '高三',
      '脚踏实地，仰望星空',
      DEMO_INVITE_CODE,
      DEMO_TEACHER_OPENID,
      42,
      JSON.stringify(timetable),
      ts,
      DEMO_TEACHER_OPENID,
      oldTs,
      ts
    );

    ctx.db.prepare(`
      INSERT INTO users (
        id, openid, role, name, className, subject, studentNo, gender, title, signature,
        classId, classIds, createdAt, updatedAt
      ) VALUES (?, ?, 'teacher', ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'demo_teacher_user',
      DEMO_TEACHER_OPENID,
      '李明老师',
      '高三(2)班',
      '数学',
      '男',
      '班主任',
      '把每一件小事做好',
      DEMO_CLASS_ID,
      JSON.stringify([DEMO_CLASS_ID]),
      oldTs,
      oldTs
    );

    students.forEach((student, index) => {
      ctx.db.prepare(`
        INSERT INTO users (
          id, openid, role, name, className, subject, studentNo, gender, title, signature,
          classId, classIds, createdAt, updatedAt
        ) VALUES (?, ?, 'student', ?, ?, '', ?, ?, '', ?, ?, '[]', ?, ?)
      `).run(
        student.id,
        student.openid,
        student.name,
        '高三(2)班',
        student.no,
        student.gender,
        student.signature,
        DEMO_CLASS_ID,
        oldTs + index,
        oldTs + index
      );
    });

    const exam1Ts = ts - 30 * 24 * 3600 * 1000;
    const exam2Ts = ts - 10 * 24 * 3600 * 1000;
    const exams = [
      { id: 'demo_exam_1', name: '第一次月考', date: dateOffset(-30), ts: exam1Ts },
      { id: 'demo_exam_2', name: '期中考试', date: dateOffset(-10), ts: exam2Ts },
    ];
    exams.forEach((exam) => {
      ctx.db.prepare(`
        INSERT INTO exams (
          id, classId, className, name, date, subjects, fullScore, published,
          teacherOpenid, ts, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, 100, 1, ?, ?, ?, ?)
      `).run(
        exam.id,
        DEMO_CLASS_ID,
        '高三(2)班',
        exam.name,
        exam.date,
        JSON.stringify(DEFAULT_SUBJECTS),
        DEMO_TEACHER_OPENID,
        exam.ts,
        exam.ts,
        exam.ts
      );
    });

    const exam1Scores = {
      demo_student: [86, 87, 89, 82, 84, 80],
      demo_student_02: [78, 83, 76, 80, 73, 81],
      demo_student_03: [89, 85, 91, 86, 88, 87],
      demo_student_04: [65, 67, 62, 68, 70, 66],
      demo_student_05: [75, 78, 79, 73, 77, 76],
    };
    const exam2Scores = {
      demo_student: [88, 95, 91, 86, 90, 84],
      demo_student_02: [82, 88, 79, 84, 77, 86],
      demo_student_03: [92, 90, 94, 89, 93, 91],
      demo_student_04: [68, 72, 65, 70, 74, 69],
      demo_student_05: [78, 81, 83, 75, 80, 79],
    };
    const scoreName = new Map(students.map((student) => [student.openid, student.name]));
    const insertScores = (examId, scoreTable, scoreTs) => {
      Object.entries(scoreTable).forEach(([openid, values]) => {
        const scoreMap = {};
        DEFAULT_SUBJECTS.forEach((subject, index) => {
          scoreMap[subject] = values[index];
        });
        ctx.db.prepare(`
          INSERT INTO scores (id, classId, examId, studentOpenid, studentName, scores, updatedAt, ts)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          `${examId}_${openid}`,
          DEMO_CLASS_ID,
          examId,
          openid,
          scoreName.get(openid) || '',
          JSON.stringify(scoreMap),
          scoreTs,
          scoreTs
        );
      });
    };
    insertScores('demo_exam_1', exam1Scores, exam1Ts);
    insertScores('demo_exam_2', exam2Scores, exam2Ts);

    const homeworks = [
      {
        id: 'demo_hw_1',
        subject: '数学',
        title: '函数与导数专题练习',
        content: '完成练习册第 36–38 页，重点整理错题步骤。',
        deadline: dateOffset(1),
        ts: ts - 12 * 3600 * 1000,
      },
      {
        id: 'demo_hw_2',
        subject: '英语',
        title: '阅读理解两篇',
        content: '完成两篇阅读理解，并标出每道题在原文中的依据。',
        deadline: dateOffset(-2),
        ts: ts - 5 * 24 * 3600 * 1000,
      },
      {
        id: 'demo_hw_3',
        subject: '物理',
        title: '力学实验报告',
        content: '整理实验数据，画出 v-t 图像并写出误差分析。',
        deadline: dateOffset(5),
        ts: ts - 2 * 3600 * 1000,
      },
    ];
    homeworks.forEach((hw) => {
      ctx.db.prepare(`
        INSERT INTO homeworks (id, classId, className, subject, title, content, deadline, teacherOpenid, ts, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        hw.id,
        DEMO_CLASS_ID,
        '高三(2)班',
        hw.subject,
        hw.title,
        hw.content,
        hw.deadline,
        DEMO_TEACHER_OPENID,
        hw.ts,
        hw.ts
      );
    });

    const submissions = [
      {
        id: 'demo_hw_1_demo_student_02', homeworkId: 'demo_hw_1', openid: 'demo_student_02', name: '林浩',
        content: '已完成全部练习，第 37 页第 6 题用了两种方法。', images: [], late: 0,
        score: null, comment: '', gradedAt: 0, ts: ts - 3 * 3600 * 1000,
      },
      {
        id: 'demo_hw_1_demo_student_03', homeworkId: 'demo_hw_1', openid: 'demo_student_03', name: '周思涵',
        content: '练习已完成，错题已订正。', images: [], late: 0,
        score: 96, comment: '过程完整，订正很认真。', gradedAt: ts - 2 * 3600 * 1000, ts: ts - 2 * 3600 * 1000,
      },
      {
        id: 'demo_hw_2_demo_student', homeworkId: 'demo_hw_2', openid: DEMO_STUDENT_OPENID, name: '陈小雨',
        content: '两篇阅读均已完成，第二篇错题已标记原文依据。', images: [], late: 1,
        score: 92, comment: '定位准确，继续保持！', gradedAt: ts - 2 * 24 * 3600 * 1000, ts: ts - 3 * 24 * 3600 * 1000,
      },
      {
        id: 'demo_hw_2_demo_student_02', homeworkId: 'demo_hw_2', openid: 'demo_student_02', name: '林浩',
        content: '已完成阅读理解两篇。', images: [], late: 0,
        score: 85, comment: '细节题再仔细一些。', gradedAt: ts - 4 * 24 * 3600 * 1000, ts: ts - 4 * 24 * 3600 * 1000,
      },
    ];
    submissions.forEach((sub) => {
      ctx.db.prepare(`
        INSERT INTO submissions (
          id, homeworkId, classId, studentOpenid, studentName, status, content, images,
          late, score, comment, gradedAt, gradedBy, submittedAt, ts
        ) VALUES (?, ?, ?, ?, ?, '已提交', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        sub.id,
        sub.homeworkId,
        DEMO_CLASS_ID,
        sub.openid,
        sub.name,
        sub.content,
        JSON.stringify(sub.images),
        sub.late,
        sub.score,
        sub.comment,
        sub.gradedAt,
        sub.gradedAt ? DEMO_TEACHER_OPENID : '',
        sub.ts,
        sub.ts
      );
    });

    const reviews = [
      {
        id: 'demo_review_1', studentOpenid: DEMO_STUDENT_OPENID, studentName: '陈小雨', type: '表扬',
        content: '期中考试数学进步明显，课堂上的思路分享也很清晰，继续保持！',
        reply: '谢谢老师，我会继续努力！', replyTs: ts - 8 * 24 * 3600 * 1000, ts: ts - 9 * 24 * 3600 * 1000,
      },
      {
        id: 'demo_review_2', studentOpenid: DEMO_STUDENT_OPENID, studentName: '陈小雨', type: '进步',
        content: '最近一周的作业提交更及时，错题订正也比之前完整。',
        reply: '', replyTs: 0, ts: ts - 4 * 24 * 3600 * 1000,
      },
      {
        id: 'demo_review_3', studentOpenid: DEMO_STUDENT_OPENID, studentName: '陈小雨', type: '建议',
        content: '英语阅读理解要注意概括题，先抓住段落中心句，再组织语言。',
        reply: '', replyTs: 0, ts: ts - 1 * 24 * 3600 * 1000,
      },
      {
        id: 'demo_review_4', studentOpenid: 'demo_student_02', studentName: '林浩', type: '建议',
        content: '函数专题练习完成得不错，注意书写关键步骤。',
        reply: '', replyTs: 0, ts: ts - 2 * 24 * 3600 * 1000,
      },
    ];
    reviews.forEach((review) => {
      ctx.db.prepare(`
        INSERT INTO reviews (
          id, classId, studentOpenid, studentName, teacherOpenid, teacherName,
          subject, type, content, reply, replyTs, ts, createdAt
        ) VALUES (?, ?, ?, ?, ?, '李明老师', '数学', ?, ?, ?, ?, ?, ?)
      `).run(
        review.id,
        DEMO_CLASS_ID,
        review.studentOpenid,
        review.studentName,
        DEMO_TEACHER_OPENID,
        review.type,
        review.content,
        review.reply,
        review.replyTs,
        review.ts,
        review.ts
      );
    });

    ctx.db.prepare(`
      INSERT INTO broadcasts (id, text, classId, className, fromOpenid, ts, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      'demo_broadcast_welcome',
      '欢迎使用班管管校园广播，请及时关注班级通知。',
      DEMO_CLASS_ID,
      '高三(2)班',
      DEMO_TEACHER_OPENID,
      ts - 2 * 3600 * 1000,
      ts - 2 * 3600 * 1000
    );
  });
  ctx.invalidateStats(DEMO_CLASS_ID);
  return true;
}

function demoLogin(ctx, _auth, data) {
  ensureDemoData(ctx);
  const role = data.role === 'student' ? 'student' : 'teacher';
  const openid = role === 'student' ? DEMO_STUDENT_OPENID : DEMO_TEACHER_OPENID;
  const identity = ctx.db.prepare('SELECT * FROM identities WHERE openid = ?').get(openid);
  const token = createSession(ctx.db, openid);
  return {
    ok: true,
    token,
    openid,
    recoveryCode: identity.recoveryCode,
    user: getUserByOpenid(ctx.db, openid),
  };
}

module.exports = {
  ensureDemoData,
  demoLogin,
  DEMO_CLASS_ID,
  DEMO_INVITE_CODE,
  DEMO_TEACHER_OPENID,
  DEMO_STUDENT_OPENID,
};

