import assert from 'node:assert/strict';
import test from 'node:test';

import { loadCatalogData } from '../src/catalog/data.js';
import { renderGeneratedDocs } from '../src/catalog/docs.js';
import { applyCurateChanges } from '../src/catalog/mutations.js';
import { buildCatalog, getNeighbors } from '../src/tui/catalog.js';
import './helpers.js';

test('the verified mark follows the trust level', () => {
  const data = loadCatalogData();
  const skill = { ...data.skills[0], trust: 'listed', verified: false, lastVerified: '' };

  const verified = applyCurateChanges(skill, { trust: 'verified' }, data);
  assert.equal(verified.verified, true);
  assert.notEqual(verified.lastVerified, '');

  const cleared = applyCurateChanges(verified, { clearVerified: true }, data);
  assert.equal(cleared.verified, false);
  assert.equal(cleared.lastVerified, '');
});

test('generated docs keep dollar signs in descriptions', () => {
  const data = loadCatalogData();
  const [first, ...others] = data.workAreas;
  const description = "Costs $& and $1 and $'";
  const { readme } = renderGeneratedDocs({ ...data, workAreas: [{ ...first, description }, ...others] });
  assert.ok(readme.includes(description));
});

test('neighbors include skills that share a collection but not a shelf', () => {
  const catalog = buildCatalog();
  const isCompanion = (collection, skill) => (other) =>
    other !== skill && other.workArea !== skill.workArea && collection.skills.includes(other);

  const crossesShelves = catalog.skills.find((skill) =>
    catalog.collections.some(
      (collection) =>
        collection.skills.includes(skill) && catalog.skills.some(isCompanion(collection, skill)),
    ),
  );
  const neighbors = getNeighbors(catalog, crossesShelves, catalog.skills.length);
  assert.ok(neighbors.some((neighbor) => neighbor.workArea !== crossesShelves.workArea));
  assert.ok(!neighbors.includes(crossesShelves));
});
