const test = require('node:test');
const assert = require('node:assert/strict');
const { compareVersions, parseVersion, checkForUpdate } = require('../src/services/updateCheck');

const reply = (body, ok = true) => async () => ({ ok, json: async () => body });

test('versions compare numerically, not as text', () => {
  assert.equal(compareVersions('1.10.0', '1.9.0'), 1);
  assert.equal(compareVersions('v1.2.0', '1.2.0'), 0);
  assert.equal(compareVersions('1.1.0', '1.2.0'), -1);
  assert.equal(compareVersions('nonsense', '1.2.0'), 0);
  assert.equal(parseVersion('1.2.0-beta'), null);
});

test('a newer release is reported with a page built from the version', async () => {
  const r = await checkForUpdate('1.1.0', reply({ tag_name: 'v1.2.0', html_url: 'https://evil.example' }));
  assert.deepEqual(r, { available: true, version: '1.2.0', url: 'https://github.com/grlnsngh/YT/releases/tag/v1.2.0' });
});

test('same, older, draft, prerelease, bad or failed responses report nothing', async () => {
  assert.equal((await checkForUpdate('1.2.0', reply({ tag_name: 'v1.2.0' }))).available, false);
  assert.equal((await checkForUpdate('1.3.0', reply({ tag_name: 'v1.2.0' }))).available, false);
  assert.equal((await checkForUpdate('1.1.0', reply({ tag_name: 'v1.2.0', draft: true }))).available, false);
  assert.equal((await checkForUpdate('1.1.0', reply({ tag_name: 'v1.2.0', prerelease: true }))).available, false);
  assert.equal((await checkForUpdate('1.1.0', reply({ tag_name: 'latest' }))).available, false);
  assert.equal((await checkForUpdate('1.1.0', reply({}, false))).available, false);
  assert.equal((await checkForUpdate('1.1.0', async () => { throw new Error('offline'); })).available, false);
});
