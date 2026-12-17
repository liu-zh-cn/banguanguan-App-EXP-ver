const {
  id,
  nowMs,
  clean,
  normalizeInviteCode,
  toClass,
  toBroadcast,
} = require('./helpers');
const { getUserByOpenid } = require('./account');
const { guardAllowed, guardFailed, guardPassed } = require('./classes');

const RATE_LIMIT = 6;
const RATE_WINDOW = 60 * 1000;

function checkRateLimit(ctx, openid, scope, limit = RATE_LIMIT) {
  const bucket = Math.floor(nowMs() / RATE_WINDOW);
  const key = `${scope}_${openid}_${bucket}`;
  const row = ctx.db.prepare('SELECT * FROM rate_limits WHERE id = ?').get(key);
  if (row) {
    if ((row.count || 0) >= limit) return true;
    ctx.db.prepare('UPDATE rate_limits SET count = count + 1, ts = ? WHERE id = ?').run(nowMs(), key);
    return false;
  }
  ctx.db.prepare(
    'INSERT INTO rate_limits (id, openid, scope, count, ts) VALUES (?, ?, ?, 1, ?)'
  ).run(key, openid, scope, nowMs());
  return false;
}

function sendBroadcast(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const text = String(data.text || '').trim().slice(0, 200);
  if (!text) return { ok: false, msg: '内容不能为空' };
  const user = getUserByOpenid(ctx.db, auth.openid);
  if (!user) return { ok: false, msg: '未注册' };
  if (user.role !== 'teacher') return { ok: false, msg: '仅老师可发送广播' };
  if (!user.classId) return { ok: false, msg: '请先创建班级' };
  if (checkRateLimit(ctx, auth.openid, 'sendBroadcast')) {
    return { ok: false, code: 'RATE_LIMITED', msg: '发送太频繁，请一分钟后再试' };
  }
  const broadcastId = id('bc');
  const ts = nowMs();
  ctx.db.prepare(`
    INSERT INTO broadcasts (id, text, classId, className, fromOpenid, ts, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(broadcastId, text, user.classId, user.className || '', auth.openid, ts, ts);
  return { ok: true, id: broadcastId, classId: user.classId };
}

function getBroadcast(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const code = normalizeInviteCode(data.inviteCode);
  if (!code) return { ok: false, code: 'MISSING_INVITE_CODE', msg: '缺少邀请码' };
  const classRow = ctx.db.prepare('SELECT * FROM classes WHERE inviteCode = ?').get(code);
  if (!classRow) {
    const gate = guardAllowed(ctx.db, auth.openid);
    if (!gate.ok) return gate;
    guardFailed(ctx.db, auth.openid);
    return { ok: false, code: 'INVALID_INVITE', msg: '邀请码无效' };
  }
  guardPassed(ctx.db, auth.openid);
  const cls = toClass(classRow);
  const latest = ctx.db
    .prepare('SELECT * FROM broadcasts WHERE classId = ? ORDER BY ts DESC LIMIT 1')
    .get(cls.id);
  const broadcast = latest ? toBroadcast(latest) : null;
  return {
    ok: true,
    className: cls.name || '',
    broadcast: broadcast ? { ts: broadcast.ts || 0, text: broadcast.text || '' } : null,
  };
}

function tts(ctx, auth, data) {
  if (!auth) return { ok: false, msg: '未登录' };
  const text = String(data.text || '').trim();
  if (!text) return { ok: false, msg: '空文本' };
  if (text.length > 200) return { ok: false, msg: '文本过长（最多 200 字）' };
  // App uses native text-to-speech on-device. Keep the action compatible with the old cloud API.
  return { ok: true, useDeviceSpeech: true, text };
}

module.exports = { sendBroadcast, getBroadcast, tts, checkRateLimit };

