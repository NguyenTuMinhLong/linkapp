import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCode, isHttpUrl, validateLink } from '../src/validate.js';

test('generateCode đúng độ dài, không có ký tự dễ nhầm', () => {
  for (let i = 0; i < 200; i++) assert.match(generateCode(8), /^[^0O1lI]{8}$/);
});

test('isHttpUrl chỉ nhận http/https', () => {
  assert.equal(isHttpUrl('https://example.com/a?b=1'), true);
  assert.equal(isHttpUrl('javascript:alert(1)'), false);
  assert.equal(isHttpUrl('not a url'), false);
});

test('validateLink trim dữ liệu hợp lệ', () => {
  const { value } = validateLink({ url: '  https://example.com ', title: ' Demo ' });
  assert.deepEqual(value, { url: 'https://example.com', title: 'Demo', code: '' });
});

test('validateLink báo lỗi từng field', () => {
  const { errors } = validateLink({ url: 'ftp://x', title: 'a'.repeat(121), code: 'a b' });
  assert.deepEqual(Object.keys(errors).sort(), ['code', 'title', 'url']);
});
