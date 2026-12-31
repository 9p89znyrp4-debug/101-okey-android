const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'engine/index.js'));
for (const file of ['functions/engine.js', 'app/src/main/assets/engine.js']) {
  const target = path.join(root, file);
  if (process.argv.includes('--write')) fs.writeFileSync(target, source);
  if (!fs.readFileSync(target).equals(source)) throw Error(file + ' is stale. Run node scripts/sync-engine.cjs --write');
}
