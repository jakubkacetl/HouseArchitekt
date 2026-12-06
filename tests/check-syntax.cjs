const { readdirSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const files = readdirSync('dist').filter(f=>f.endsWith('.js'));
if (!files.length) throw Error('No application scripts found');
for (const f of files) execFileSync(process.execPath,['--check','dist/'+f],{stdio:'inherit'});
