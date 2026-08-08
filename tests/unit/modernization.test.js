const assert = require('node:assert/strict');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { getDefaultUserCachePath, sha256Path } = require('../../lib/shared');
const spawn = require('../../lib/spawn');

test('spawn returns buffered output', async () => {
  const result = await spawn(process.execPath, [
    '-e',
    'process.stdout.write("ready")',
  ]);

  assert.equal(result.code, 0);
  assert.equal(result.stdoutBuffer.toString(), 'ready');
  assert.equal(result.stderrBuffer.length, 0);
});

test('spawn rejects with buffered output and the exit code', async () => {
  await assert.rejects(
    spawn(process.execPath, [
      '-e',
      'process.stderr.write("failed"); process.exit(3)',
    ]),
    (error) => {
      assert.equal(error.code, 3);
      assert.equal(error.stderrBuffer.toString(), 'failed');
      return true;
    }
  );
});

test('cache paths preserve the historical macOS and Linux locations', () => {
  assert.equal(
    getDefaultUserCachePath('darwin', { HOME: '/Users/example' }),
    '/Users/example/Library/Caches/serverless-python-requirements'
  );
  assert.equal(
    getDefaultUserCachePath('linux', { HOME: '/home/example' }),
    '/home/example/.cache/serverless-python-requirements'
  );
  assert.equal(
    getDefaultUserCachePath('linux', {
      HOME: '/home/example',
      XDG_CACHE_HOME: '/var/cache/example',
    }),
    '/var/cache/example/serverless-python-requirements'
  );
});

test('sha256Path hashes file contents with the native crypto implementation', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'sls-py-req-'));
  const file = path.join(directory, 'requirements.txt');
  try {
    writeFileSync(file, 'requests==2.32.5\n');
    assert.equal(
      sha256Path(file),
      'c0ee2c01270411fcd5c8bf8e78d080237c4d1c61ae34d197c935d29cf50a8833'
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
