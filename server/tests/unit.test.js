const { slugify, cleanSlug } = require('../src/utils/slug');
const { sanitizeArticleHtml } = require('../src/utils/sanitize');
const { getPagination, pageResult } = require('../src/utils/pagination');
const { isStrongPassword } = require('../src/utils/password');

describe('slug 工具', () => {
  test('纯英文标题生成合法 slug', () => {
    expect(slugify('Hello World!')).toBe('hello-world');
    expect(slugify('Express 5 + SQLite')).toBe('express-5-sqlite');
  });

  test('空标题使用兜底值', () => {
    expect(slugify('')).toBe('item');
    expect(slugify('###')).toBe('item');
  });

  test('cleanSlug 限制长度并清理符号', () => {
    const long = 'a'.repeat(120);
    expect(cleanSlug(long).length).toBe(80);
  });
});

describe('HTML 清洗', () => {
  test('移除脚本、事件属性与 javascript 协议', () => {
    const cleaned = sanitizeArticleHtml(
      '<p onclick="x()">ok<script>alert(1)</script><a href="javascript:alert(1)">link</a></p>',
    );
    expect(cleaned).not.toContain('<script');
    expect(cleaned).not.toContain('onclick');
    expect(cleaned).not.toContain('javascript:');
    expect(cleaned).toContain('ok');
  });

  test('保留安全的富文本结构', () => {
    const cleaned = sanitizeArticleHtml('<h2>标题</h2><p><strong>粗体</strong><img src="https://x.test/a.png"></p>');
    expect(cleaned).toContain('<h2>标题</h2>');
    expect(cleaned).toContain('<strong>粗体</strong>');
    expect(cleaned).toContain('<img');
  });
});

describe('分页工具', () => {
  test('默认值与上限', () => {
    expect(getPagination({})).toMatchObject({ page: 1, pageSize: 10, offset: 0 });
    expect(getPagination({ page: '3', pageSize: '20' })).toMatchObject({ page: 3, pageSize: 20, offset: 40 });
    expect(getPagination({ page: '-1', pageSize: '999' })).toMatchObject({ page: 1, pageSize: 100, offset: 0 });
  });

  test('分页响应结构', () => {
    expect(pageResult([1], 1, 1, 10)).toEqual({ list: [1], page: 1, pageSize: 10, total: 1 });
  });
});

describe('密码强度', () => {
  test('必须同时包含字母与数字且不少于 8 位', () => {
    expect(isStrongPassword('admin123')).toBe(true);
    expect(isStrongPassword('abcdefgh')).toBe(false);
    expect(isStrongPassword('12345678')).toBe(false);
    expect(isStrongPassword('a1')).toBe(false);
  });
});