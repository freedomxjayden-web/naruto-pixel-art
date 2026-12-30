import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'shinobi-checks-'));
try {
  for(const name of ['verify-rebuild','verify-stage2','verify-branches','verify-character-art','verify-core']) {
    const output=join(dir,`${name}.cjs`);
    execFileSync('node_modules/.bin/esbuild',[`scripts/${name}.ts`,'--bundle','--platform=node','--format=cjs',`--outfile=${output}`],{stdio:'inherit'});
    execFileSync(process.execPath,[output],{stdio:'inherit'});
  }
} finally { rmSync(dir,{recursive:true,force:true}); }
