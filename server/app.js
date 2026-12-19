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
const http = require('node:http');
const crypto = require('node:crypto');
const { openDatabase } = require('./db');
const authService = require('./auth');
const accountService = require('./account');
const classService = require('./classes');
const homeworkService = require('./homework');
const examService = require('./exams');
const reviewService = require('./reviews');
const broadcastService = require('./broadcasts');
const demoService = require('./demo');

const ACTIONS = {
  'auth.guest': authService.authGuest,
  login: authService.login,
  loginWithCode: authService.loginWithCode,
  logout: authService.logout,
  'demo.login': demoService.demoLogin,
  register: accountService.register,
  updateProfile: accountService.updateProfile,
  myClass: accountService.myClass,
  createClass: classService.createClass,
  joinClass: classService.joinClass,
  applyJoinClass: classService.applyJoinClass,
  manageTeachers: classService.manageTeachers,
  switchClass: classService.switchClass,
  saveTimetable: classService.saveTimetable,
  quitClass: classService.quitClass,
  getClassByCode: classService.getClassByCode,
  assignHomework: homeworkService.assignHomework,
  listHomework: homeworkService.listHomework,
  submitHomework: homeworkService.submitHomework,
  deleteHomework: homeworkService.deleteHomework,
  gradeHomework: homeworkService.gradeHomework,
  studentProfile: homeworkService.studentProfile,
  createExam: examService.createExam,
  deleteExam: examService.deleteExam,
  listExams: examService.listExams,
  getExamScores: examService.getExamScores,
  inputScores: examService.inputScores,
  setExamPublished: examService.setExamPublished,
  myScores: examService.myScores,
  classStats: examService.classStats,
  addReview: reviewService.addReview,
  listReviews: reviewService.listReviews,
  replyReview: reviewService.replyReview,
  sendBroadcast: broadcastService.sendBroadcast,
  getBroadcast: broadcastService.getBroadcast,
  tts: broadcastService.tts,
};

const PUBLIC_ACTIONS = new Set(['auth.guest', 'loginWithCode', 'demo.login']);

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  });
  res.end(body);
}

function readJson(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new HttpError(413, '请求内容过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch (_) {
        reject(new HttpError(400, 'JSON 格式错误'));
      }
    });
    req.on('error', reject);
  });
}

function createApp(options = {}) {
  const dbPath = options.dbPath || process.env.DB_PATH || path.join(__dirname, 'data', 'banguanguan.sqlite');
  const uploadDir = options.uploadDir || process.env.UPLOAD_DIR || path.join(__dirname, 'data', 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  const db = openDatabase(dbPath);
  const ctx = {
    db,
    uploadDir,
    statsCache: new Map(),
    requireTeacherApproval: options.requireTeacherApproval !== undefined
      ? Boolean(options.requireTeacherApproval)
      : process.env.REQUIRE_TEACHER_APPROVAL === '1',
    invalidateStats(classId) {
      if (classId) ctx.statsCache.delete(classId);
    },
  };

  function invoke(name, auth, data) {
    const handler = ACTIONS[name];
    if (!handler) return { ok: false, msg: `未知接口：${name}` };
    if (!auth && !PUBLIC_ACTIONS.has(name)) return { ok: false, msg: '未登录' };
    try {
      return handler(ctx, auth, data && typeof data === 'object' ? data : {});
    } catch (error) {
      console.error(`[api:${name}]`, error);
      return { ok: false, msg: '服务器内部错误，请稍后重试' };
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        });
        return res.end();
      }

      if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          service: 'banguanguan-api',
          version: '1.0.0',
          time: Date.now(),
        });
      }

      if (req.method === 'GET' && url.pathname.startsWith('/uploads/')) {
        const fileName = path.basename(decodeURIComponent(url.pathname.slice('/uploads/'.length)));
        const fullPath = path.resolve(uploadDir, fileName);
        const root = `${path.resolve(uploadDir)}${path.sep}`;
        if (!fullPath.startsWith(root)) return sendJson(res, 403, { ok: false, msg: '非法路径' });
        if (!fs.existsSync(fullPath)) return sendJson(res, 404, { ok: false, msg: '文件不存在' });
        const ext = path.extname(fileName).toLowerCase();
        const stat = fs.statSync(fullPath);
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Content-Length': stat.size,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Access-Control-Allow-Origin': '*',
        });
        return fs.createReadStream(fullPath).pipe(res);
      }

      if (req.method === 'POST' && url.pathname === '/api/invoke') {
        const body = await readJson(req, 2 * 1024 * 1024);
        const name = String(body.name || '');
        const auth = authService.authenticate(ctx, req);
        const result = invoke(name, auth, body.data || {});
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && url.pathname === '/api/upload') {
        const auth = authService.authenticate(ctx, req);
        if (!auth) return sendJson(res, 401, { ok: false, msg: '未登录' });
        const body = await readJson(req, 10 * 1024 * 1024);
        const mimeType = String(body.mimeType || 'image/jpeg').toLowerCase();
        const ext = EXT_BY_MIME[mimeType];
        if (!ext) return sendJson(res, 200, { ok: false, msg: '仅支持 JPG、PNG、WebP 或 GIF 图片' });
        const raw = String(body.dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
        if (!raw) return sendJson(res, 200, { ok: false, msg: '图片内容为空' });
        const buffer = Buffer.from(raw, 'base64');
        if (!buffer.length) return sendJson(res, 200, { ok: false, msg: '图片内容无效' });
        if (buffer.length > 4 * 1024 * 1024) return sendJson(res, 200, { ok: false, msg: '单张图片不能超过 4MB' });
        const fileName = `${crypto.randomBytes(12).toString('hex')}${ext}`;
        fs.writeFileSync(path.join(uploadDir, fileName), buffer);
        return sendJson(res, 200, {
          ok: true,
          url: `/uploads/${fileName}`,
          mimeType,
          size: buffer.length,
        });
      }

      return sendJson(res, 404, { ok: false, msg: '接口不存在' });
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      if (!(error instanceof HttpError)) console.error('[http]', error);
      if (!res.headersSent) sendJson(res, status, { ok: false, msg: error.message || '请求失败' });
      else res.end();
    }
  });

  return {
    server,
    ctx,
    invoke,
    close() {
      try {
        db.close();
      } catch (_) {
        // Database may already be closed in tests.
      }
    },
  };
}

module.exports = { createApp, ACTIONS, PUBLIC_ACTIONS };

