const fs = require('fs');

/**
 * 通过文件头魔数识别真实类型。仅支持白名单类型，避免 ESM 依赖与外部探测服务。
 * 返回 { mime, ext } 或 null。
 */
function detectFileType(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(16);
    const bytes = fs.readSync(fd, buf, 0, 16, 0);
    if (bytes >= 8) {
      if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return { mime: 'image/png', ext: 'png' };
      }
    }
    if (bytes >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { mime: 'image/jpeg', ext: 'jpg' };
    }
    if (bytes >= 6) {
      const head6 = buf.subarray(0, 6).toString('ascii');
      if (head6 === 'GIF87a' || head6 === 'GIF89a') return { mime: 'image/gif', ext: 'gif' };
    }
    if (bytes >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF'
      && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
      return { mime: 'image/webp', ext: 'webp' };
    }
    if (bytes >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
      return { mime: 'application/pdf', ext: 'pdf' };
    }
    if (bytes >= 4) {
      const head4 = buf.subarray(0, 4);
      if (head4.equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
        || head4.equals(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
        || head4.equals(Buffer.from([0x50, 0x4b, 0x07, 0x08]))) {
        return { mime: 'application/zip', ext: 'zip' };
      }
    }
    return null;
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { detectFileType };