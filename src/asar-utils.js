const fs = require('node:fs');
const crypto = require('node:crypto');

function readAsarHeader(archivePath) {
  const data = fs.readFileSync(archivePath);
  if (data.length < 16 || data.readUInt32LE(0) !== 4) throw new Error('Invalid ASAR header');
  const headerSize = data.readUInt32LE(4);
  const jsonSize = data.readUInt32LE(12);
  if (8 + headerSize > data.length || 16 + jsonSize > data.length) throw new Error('Truncated ASAR header');
  return {
    data,
    payloadStart: 8 + headerSize,
    header: JSON.parse(data.subarray(16, 16 + jsonSize).toString('utf8'))
  };
}

function readAsarTextFile(archivePath, relativePath) {
  const { data, payloadStart, header } = readAsarHeader(archivePath);
  let entry = header;
  for (const part of relativePath.split('/')) entry = entry.files?.[part];
  if (!entry || entry.files || entry.link || entry.unpacked) throw new Error(`ASAR file not found: ${relativePath}`);
  return data.subarray(payloadStart + Number(entry.offset), payloadStart + Number(entry.offset) + entry.size).toString('utf8');
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

module.exports = { readAsarHeader, readAsarTextFile, sha256File };
