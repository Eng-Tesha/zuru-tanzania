const fs = require('fs');
const path = require('path');
require('../src/config/logging-bootstrap');
const { build } = require('../src/openapi/spec');

const outDir = path.join(__dirname, '..', 'docs');
const outFile = path.join(outDir, 'openapi.json');

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, `${JSON.stringify(build(), null, 2)}\n`);
console.log(`wrote ${path.relative(process.cwd(), outFile)}`);
