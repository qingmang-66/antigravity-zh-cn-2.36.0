const fs = require('node:fs');

function createAsarFixture(filePath, files) {
  const tree = { files: {} };
  const chunks = [];
  let offset = 0;
  for (const [relative, content] of Object.entries(files)) {
    const parts = relative.split('/');
    let node = tree;
    for (const part of parts.slice(0, -1)) {
      node.files[part] ||= { files: {} };
      node = node.files[part];
    }
    const body = Buffer.from(content);
    node.files[parts.at(-1)] = { size: body.length, offset: String(offset) };
    chunks.push(body);
    offset += body.length;
  }
  const json = Buffer.from(JSON.stringify(tree));
  const aligned = Math.ceil(json.length / 4) * 4;
  const headerSize2 = 4 + aligned;
  const headerSize = 4 + headerSize2;
  const header = Buffer.alloc(16 + aligned);
  header.writeUInt32LE(4, 0);
  header.writeUInt32LE(headerSize, 4);
  header.writeUInt32LE(headerSize2, 8);
  header.writeUInt32LE(json.length, 12);
  json.copy(header, 16);
  fs.writeFileSync(filePath, Buffer.concat([header, ...chunks]));
}

module.exports = { createAsarFixture };
