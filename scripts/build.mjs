import { build } from 'esbuild';
import { readFile, writeFile, mkdir, cp, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(root, 'web');
const output = resolve(root, 'dist');
const required = [
  'index.html', 'manifest.webmanifest', 'pwa.js', 'pwa.css', 'sw.js', 'assets/pwa-icon-180.png', 'assets/pwa-icon-192.png', 'assets/pwa-icon-512.png', 'assets/pwa-maskable-512.png', 'form-validation.js', 'operations.js', 'operations.css', 'academy.js', 'training-protocol.js', 'meetings.js', 'permissions.js', 'app.js', 'assessment-grid.js', 'employee-assignment.js', 'employee-service.js', 'pms.js', 'pms-draft.js', 'employee-delete.js', 'employee-photo.js', 'training-history.js', 'group-training.js', 'import-review.js', 'ux.js', 'ux.css', 'data.js', 'style.css',
  'assets/logo-walyah.png', 'assets/mark.svg', 'assets/xlsx.full.min.js',
  'documents/Modele_import_multiformations_CDL.xlsx', 'documents/Modele_import_salaries_Walyah.xlsx', 'documents/Modele_import_formations_groupees_CDL.xlsx', 'documents/catalogue-walyah-v2.1.pdf', 'documents/referentiel-evaluation-v2.1.pdf',
];
// Les sources sont contrôlées avant toute modification du dossier généré.
for (const file of required) {
  const info = await stat(resolve(source, file)).catch(() => null);
  if (!info?.isFile()) {
    throw new Error(`Source manquante : web/${file}. Remplacez le projet par l’archive complète correspondant à cette version, avec le dossier web à sa racine.`);
  }
}
const identitySource = resolve(root, 'src/identity.js');
if (!(await stat(identitySource).catch(() => null))?.isFile()) throw new Error('Source manquante : src/identity.js.');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(await readFile(resolve(source, 'data.js'), 'utf8'), ctx, { filename: 'web/data.js' });
const catalogue = ctx.window.WALYAH_COURSES;
if (!Array.isArray(catalogue) || catalogue.length !== 27 || new Set(catalogue.map(c => c.id)).size !== 27) {
  throw new Error('Le catalogue source doit contenir les 27 formations officielles avec des codes uniques.');
}

// dist est uniquement une sortie : il peut être absent d’un clone ou d’un ZIP.
await rm(output, { recursive: true, force: true });
await cp(source, output, { recursive: true, force: true });
await build({
  absWorkingDir: root,
  entryPoints: [identitySource],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  outfile: resolve(output, 'assets/identity.js'),
  minify: true,
});
await build({absWorkingDir:root,entryPoints:[resolve(root,'src/experience.js')],bundle:true,format:'iife',platform:'browser',target:'es2022',outfile:resolve(output,'assets/experience.js'),minify:true});
await build({absWorkingDir:root,entryPoints:[resolve(root,'src/certificate-pdf.js')],bundle:true,format:'iife',platform:'browser',target:'es2022',outfile:resolve(output,'assets/certificate-pdf.js'),minify:true});
await mkdir(resolve(root, 'netlify/lib'), { recursive: true });
await writeFile(resolve(root, 'netlify/lib/catalogue.json'), JSON.stringify(catalogue));
await writeFile(resolve(output, 'config.js'), 'window.WALYAH_CONFIG = { mode: "server" };\n');

// Vérification de la sortie réellement publiée, sans connexion à une base.
for (const file of [...required, 'assets/identity.js', 'assets/experience.js', 'assets/certificate-pdf.js', 'config.js']) {
  if (!(await stat(resolve(output, file))).isFile()) throw new Error(`Fichier de publication manquant : dist/${file}`);
}
console.log('V4.60 : dist reconstruit depuis web/ ; 27 formations, logo, PDF sources et connexion prêts.');
