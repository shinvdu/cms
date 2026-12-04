const bcrypt = require('bcrypt');

const BCRYPT_ROUNDS = 12;
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_ROUNDS);
const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);
const isStrongPassword = (plain) => PASSWORD_PATTERN.test(String(plain || ''));

module.exports = { hashPassword, verifyPassword, isStrongPassword, PASSWORD_PATTERN };