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
const {
  id,
  nowMs,
  randomCode,
  formatRecoveryCode,
  normalizeRecoveryCode,
  toUser,
} = require('./helpers');

function createSession(db, openid) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, openid, createdAt) VALUES (?, ?, ?)').run(
    token,
    openid,
    nowMs()
  );
  return token;
}

function uniqueRecoveryCode(db) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = formatRecoveryCode(randomCode(8));
    const exists = db.prepare('SELECT 1 AS found FROM identities WHERE recoveryCode = ?').get(code);
    if (!exists) return code;
  }
  throw new Error('无法生成唯一账号恢复码');
}

function createIdentity(db) {
  const openid = id('app');
  const recoveryCode = uniqueRecoveryCode(db);
  db.prepare('INSERT INTO identities (openid, recoveryCode, createdAt) VALUES (?, ?, ?)').run(
    openid,
    recoveryCode,
    nowMs()
  );
  const token = createSession(db, openid);
  return { openid, recoveryCode, token };
}

function authenticate(ctx, req) {
  const header = String(req.headers.authorization || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  if (!token) return null;
  const session = ctx.db.prepare('SELECT token, openid, createdAt FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  const identity = ctx.db
    .prepare('SELECT openid, recoveryCode, createdAt FROM identities WHERE openid = ?')
    .get(session.openid);
  if (!identity) return null;
  const userRow = ctx.db.prepare('SELECT * FROM users WHERE openid = ?').get(identity.openid);
  return {
    openid: identity.openid,
    token: session.token,
    identity,
    user: toUser(userRow),
  };
}

function authGuest(ctx) {
  const guest = createIdentity(ctx.db);
  return { ok: true, openid: guest.openid, recoveryCode: guest.recoveryCode, token: guest.token, user: null };
}

function login(ctx, auth) {
  const userRow = ctx.db.prepare('SELECT * FROM users WHERE openid = ?').get(auth.openid);
  return {
    ok: true,
    openid: auth.openid,
    recoveryCode: auth.identity.recoveryCode,
    user: toUser(userRow),
  };
}

function loginWithCode(ctx, _auth, data) {
  const code = normalizeRecoveryCode(data.recoveryCode);
  if (!code) return { ok: false, msg: '请输入正确的账号恢复码（格式：BG-XXXX-XXXX）' };
  const identity = ctx.db.prepare('SELECT * FROM identities WHERE recoveryCode = ?').get(code);
  if (!identity) return { ok: false, msg: '账号恢复码无效' };
  const userRow = ctx.db.prepare('SELECT * FROM users WHERE openid = ?').get(identity.openid);
  if (!userRow) return { ok: false, msg: '该账号尚未完成注册' };
  const token = createSession(ctx.db, identity.openid);
  return {
    ok: true,
    token,
    openid: identity.openid,
    recoveryCode: identity.recoveryCode,
    user: toUser(userRow),
  };
}

function logout(ctx, auth) {
  ctx.db.prepare('DELETE FROM sessions WHERE token = ?').run(auth.token);
  return { ok: true };
}

module.exports = {
  authenticate,
  createSession,
  authGuest,
  login,
  loginWithCode,
  logout,
};

