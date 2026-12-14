// Inspect the source union directly so a new, as yet unused look cannot be
// missed just because campaign walkthroughs never visit an example.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSync } from 'vite';

export function declaredIds(name: string, path = 'shared/level.ts') {
  const { program, errors } = parseSync(path, readFileSync(path, 'utf8'));
  assert.equal(errors.length, 0, 'Unable to parse ' + path);
  for (const row of program.body) {
    if (row.type !== 'ExportNamedDeclaration') continue;
    const alias = row.declaration;
    if (alias?.type !== 'TSTypeAliasDeclaration' || alias.id.name !== name) continue;
    assert(alias.typeAnnotation.type === 'TSUnionType', path + ' expected union ' + name);
    const names = alias.typeAnnotation.types.map((t) => {
      assert(
        t.type === 'TSLiteralType' &&
          t.literal.type === 'Literal' &&
          typeof t.literal.value === 'string',
        'Expand coverage for ' + name + ' at ' + t.start,
      );
      return t.literal.value;
    });
    assert.equal(names.length, new Set(names).size, name + ' has duplicate identifiers');
    return names.sort();
  }
  throw Error('No export ' + name + ' in ' + path);
}
