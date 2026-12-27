import { randomInt } from 'node:crypto';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

export function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Trả về { value } nếu hợp lệ, { errors } nếu không. */
export function validateLink(body = {}) {
  const url = typeof body.url === 'string' ? body.url.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const errors = {};

  if (!isHttpUrl(url) || url.length > 2048) errors.url = 'URL phải bắt đầu bằng http:// hoặc https://';
  if (title.length > 120) errors.title = 'Tiêu đề tối đa 120 ký tự';
  if (code && !/^[A-Za-z0-9_-]{3,32}$/.test(code)) errors.code = 'Mã 3-32 ký tự: chữ, số, _ hoặc -';

  return Object.keys(errors).length ? { errors } : { value: { url, title, code } };
}
