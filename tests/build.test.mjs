import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, symlink, access, readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));

test('un build depuis les seules sources recrée tout dist et remplace les sorties périmées', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'walyah-clean-build-'));
  try {
    for (const path of ['web', 'scripts', 'src', 'shared', 'package.json']) await cp(join(root, path), join(temp, path), { recursive: true });
    await symlink(join(root, 'node_modules'), join(temp, 'node_modules'), 'dir');
    await assert.rejects(access(join(temp, 'dist')));
    // CWD différent pour vérifier que les chemins sont résolus depuis le projet.
    const cwd = join(temp, 'other'); await mkdir(cwd);
    const script = join(temp, 'scripts/build.mjs');
    const first = await exec(process.execPath, [script], { cwd });
    const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    assert.ok(first.stdout.includes(`V${version.replace(/\.0$/, '')} : dist reconstruit`));
    const files = ['index.html','app.js','data.js','style.css','assets/logo-walyah.png','assets/mark.svg','assets/xlsx.full.min.js','documents/Modele_import_multiformations_CDL.xlsx','documents/catalogue-walyah-v2.1.pdf','documents/referentiel-evaluation-v2.1.pdf'];
    for (const file of files) assert.deepEqual(await readFile(join(temp,'dist',file)), await readFile(join(temp,'web',file)), file);
    assert.match(await readFile(join(temp,'dist/config.js'),'utf8'), /mode: "server"/);
    assert((await readFile(join(temp,'dist/assets/identity.js'))).length > 1000);
    assert.equal(JSON.parse(await readFile(join(temp,'netlify/lib/catalogue.json'),'utf8')).length,27);
    const index = await readFile(join(temp,'dist/index.html'),'utf8');
    for (const [,asset] of index.matchAll(/(?:src|href)="([^"#]+)"/g)) if (!/^(https?:|data:)/.test(asset)) await access(join(temp,'dist',asset.split(/[?#]/)[0]));
    await writeFile(join(temp,'dist/obsolete.txt'),'ancienne sortie');
    await writeFile(join(temp,'dist/data.js'),'données périmées');
    await exec(process.execPath,[script],{cwd});
    await assert.rejects(access(join(temp,'dist/obsolete.txt')));
    assert.deepEqual(await readFile(join(temp,'dist/data.js')),await readFile(join(temp,'web/data.js')));
    // Une source manquante produit un message utile et conserve la dernière sortie.
    await rm(join(temp,'web/data.js'));
    await assert.rejects(exec(process.execPath,[script],{cwd}),e=>/Source manquante : web\/data.js/.test(e.stderr));
    await access(join(temp,'dist/data.js'));
  } finally { await rm(temp,{recursive:true,force:true}); }
});
