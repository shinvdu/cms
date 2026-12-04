const crypto = require('crypto');
const jsonwebtoken = require('jsonwebtoken');
const config = require('../config');

function signAccessToken(user) {
  return jsonwebtoken.sign(
    { sub: user.id, username: user.username },
    config.jwtSecret,
    { expiresIn: config.jwtAccessTtl },
  );
}

function verifyAccessToken(token) {
  return jsonwebtoken.verify(token, config.jwtSecret);
}

function createRefreshToken() {
  return crypto.randomBytes(48).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function refreshExpiryDate() {
  const match = String(config.jwtRefreshTtl).trim().match(/^(\d+)([smhd])$/i);
  if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const factors = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return new Date(Date.now() + value * factors[unit]);
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  createRefreshToken,
  hashToken,
  refreshExpiryDate,
};