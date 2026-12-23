import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { actorFor } from '../netlify/lib/domain.mjs';

const ux = readFileSync(new URL('../web/ux.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const operations = readFileSync(new URL('../web/operations.js', import.meta.url), 'utf8');
const nav = app.split('\n').find(line => line.startsWith('const NAV='));
function workspace(identityRole) {
  const authUser = actorFor({ id: 'test-user', email: 'test@example.invalid', roles: [identityRole] });
  const document = { addEventListener() {} };
  const icon = name => name;
  const esc = value => String(value);
  return runInNewContext(nav + '\n' + ux + '\n({ workspaceGroups, workspaceNavigation, allowedNav })', { authUser, document, icon, esc });
}

test('Académie super administrateur : PMS visible au premier niveau, sans doublon', () => {
  for (const identityRole of ['academie', 'académie', 'academy']) {
    const w = workspace(identityRole);
    assert.equal(w.workspaceGroups().filter(g => g.links.some(([path]) => path === 'pms')).length, 1);
    assert.equal(w.workspaceGroups().find(g => g.label === 'PMS · Performance')?.links[0][0], 'pms');
    assert.match(w.workspaceNavigation('pms', '').primary, /href="#pms" class="active"/);
  }
  assert.match(operations, /href="#pms">\$\{icon\('target'\)\} PMS · Performance/);
});

test('PMS : les formateurs restent bloqués, les autres profils gardent leur accès existant', () => {
  const formateur = workspace('formateur');
  assert.equal(formateur.allowedNav().some(([path]) => path === 'pms'), false);
  assert.doesNotMatch(formateur.workspaceNavigation('dashboard', '').primary, /href="#pms"/);
  for (const role of ['admin', 'dch', 'direction', 'manager', 'collaborateur']) {
    const w = workspace(role);
    assert.equal(w.allowedNav().some(([path]) => path === 'pms'), true);
    assert.equal(w.workspaceGroups().filter(g => g.links.some(([path]) => path === 'pms')).length, 1);
  }
});
