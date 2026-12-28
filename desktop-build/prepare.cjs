const fs = require('node:fs');
const path = require('node:path');
const source = path.resolve(__dirname, '../docs/app');
for (const entry of fs.readdirSync(source)) {
  const dest = path.join(__dirname, entry);
  fs.cpSync(path.join(source, entry), dest, { recursive: true, force: true });
}