import assert from 'assert';
import { readFileSync } from 'fs';
// le Worker n'exporte que son gestionnaire : on charge le fichier en exposant ses fonctions internes
const src = readFileSync(new URL('../worker/worker.js', import.meta.url), 'utf8') + '\nexport { comparer, codeNumero, verifierCode };';
const { comparer, codeNumero, verifierCode } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const f = comparer('Les enfants ont planté des graines dans le jardin.', 'Les enfant on planter des graine dans le jardin');
assert.deepStrictEqual(f, [{ attendu: 'enfants', ecrit: 'enfant' }, { attendu: 'ont', ecrit: 'on' }, { attendu: 'planté', ecrit: 'planter' }, { attendu: 'graines', ecrit: 'graine' }]);
assert.deepStrictEqual(comparer('Le chat dort.', 'Le chat dort'), []);
assert.deepStrictEqual(comparer('Le petit chat dort.', 'Le chat dort'), [{ attendu: 'petit', ecrit: '' }]);
assert.deepStrictEqual(comparer('Il a chaud.', 'Il à chaud'), [{ attendu: 'a', ecrit: 'à' }]);
const c = await codeNumero('graine-test', 1);
assert(/^DI-[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(c), c);
assert(await verifierCode(c, 'graine-test'));
assert(await verifierCode(c.toLowerCase().replace(/-/g, ' '), 'graine-test'));
assert(!(await verifierCode(c, 'autre-graine')));
assert(!(await verifierCode(c.slice(0, -1) + (c.endsWith('A') ? 'B' : 'A'), 'graine-test')));
assert.notStrictEqual(await codeNumero('graine-test', 2), c);
console.log('OK worker', c);
