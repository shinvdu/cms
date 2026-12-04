module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup-env.js'],
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  testTimeout: 30000,
  verbose: true,
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest',
  },
  // htmlparser2 及其依赖为 ESM 发布，需交给 babel-jest 转换后再加载。
  transformIgnorePatterns: [
    '/node_modules/(?!(htmlparser2|dom-serializer|domhandler|domutils|domelementtype|entities|sanitize-html)/)',
  ],
};