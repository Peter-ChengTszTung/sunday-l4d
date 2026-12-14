// Inspect the source union directly so a new, as yet unused look cannot be
// missed just because campaign walkthroughs never visit an example.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSync } from 'vite';

export function declaredIds(name: string, path = 'shared/level.ts') {
  const { program, errors } = parseSync(path, readFileSync(path, 'utf8'));
  assert.equal(errors.length, 0, 'Unable to parse ' + path);
  const aliases = program.body.flatMap((row) => {
    const alias = row.type === 'ExportNamedDeclaration' ? row.declaration : row;
    return alias?.type === 'TSTypeAliasDeclaration' ? [alias] : [];
  });
  type Node = (typeof aliases)[number]['typeAnnotation'];
  const active = new Set<string>();
  function expand(id: string): string[] {
    const alias = aliases.find((a) => a.id.name === id);
    assert(alias, 'Missing alias ' + id + ' in ' + path);
    assert(!active.has(id), 'Circular alias ' + id + ' in ' + path);
    active.add(id);
    const ids = strings(alias.typeAnnotation);
    active.delete(id);
    return ids;
  }
  function strings(t: Node): string[] {
    if (t.type === 'TSUnionType') return t.types.flatMap(strings);
    if (t.type === 'TSTypeReference' && t.typeName.type === 'Identifier')
      return expand(t.typeName.name);
    assert(
      t.type === 'TSLiteralType' &&
        t.literal.type === 'Literal' &&
        typeof t.literal.value === 'string',
      'Expand coverage for ' + name + ' at ' + t.start,
    );
    return [t.literal.value];
  }
  const names = expand(name);
  assert.equal(names.length, new Set(names).size, name + ' has duplicate identifiers');
  return names.sort();
}
