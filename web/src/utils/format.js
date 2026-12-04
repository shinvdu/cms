import dayjs from 'dayjs';

export function formatDate(value, pattern = 'YYYY-MM-DD HH:mm') {
  if (!value) return '-';
  return dayjs(value).format(pattern);
}

export function formatSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function isImage(mime) {
  return String(mime || '').startsWith('image/');
}

export async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export const STATUS_MAP = {
  published: { text: '已发布', type: 'success' },
  draft: { text: '草稿', type: 'info' },
  scheduled: { text: '定时发布', type: 'warning' },
  archived: { text: '已归档', type: 'info' },
};

export const ACTION_TYPE = {
  login: 'info',
  create: 'success',
  update: 'warning',
  delete: 'danger',
  publish: 'success',
  upload: '',
  logout: 'info',
  refresh: 'info',
  top: 'warning',
  status: 'warning',
  'change-password': 'warning',
  'reset-password': 'danger',
};