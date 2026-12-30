import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, basename, delimiter } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const script = fileURLToPath(new URL('./find.mjs', import.meta.url))
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFZkAAAAASUVORK5CYII='
const tiff = '49492a0008000000090000010300010000000100000001010300010000000100000002010300010000000800000003010300010000000100000006010300010000000100000011010400010000007a0000001501030001000000010000001601030001000000010000001701040001000000010000000000000080'
const mock = `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const data = Buffer.from('${png}', 'base64');
const mode = process.env.CLIPBOARD_FIXTURE_MODE;
const cmd = path.basename(process.argv[1]);
if (cmd === 'osascript') {
  const source = process.argv[3], file = process.argv[4];
  // The quoted path is a separate argument, never interpolated into script source.
  if (!source.includes('item 1 of argv') || !file || !file.includes('quoted') || source.includes(file)) process.exit(91);
  if (mode === 'fallback' && source.includes('PNGf')) { fs.writeFileSync(file, 'partial'); process.exit(1); }
  if (mode === 'invalid') fs.writeFileSync(file, 'not an image');
  else fs.writeFileSync(file, source.includes('TIFF') ? Buffer.from('${tiff}', 'hex') : data);
} else {
  if (mode === 'fallback' && cmd === 'wl-paste') process.exit(1);
  process.stdout.write(mode === 'invalid' ? 'not an image' : data);
}
if (mode === 'fail') process.exit(1);
`

function fixture(t, mode, previous) {
  const root = mkdtempSync(join(tmpdir(), 'find-references-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const folder = join(root, `quoted ' " directory`)
  const out = join(folder, `reference ' " image.png`)
  const bin = join(root, 'bin')
  mkdirSync(folder)
  mkdirSync(bin)
  if (previous) writeFileSync(out, previous)
  for (const name of ['osascript', 'wl-paste', 'xclip']) {
    const cmd = join(bin, name)
    writeFileSync(cmd, mock)
    chmodSync(cmd, 0o755)
  }
  const result = spawnSync(process.execPath, [script, 'paste', out], {
    env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, CLIPBOARD_FIXTURE_MODE: mode },
    encoding: 'utf8', timeout: 5000,
  })
  assert.deepEqual(readdirSync(dirname(out)), previous || result.status === 0 ? [basename(out)] : [])
  return { out, result }
}

const skip = process.platform === 'win32' ? 'uses POSIX fake clipboard executables' : false

test('paste passes quoted paths safely and publishes a newly captured image', { skip }, (t) => {
  const { out, result } = fixture(t, 'success', Buffer.alloc(150, 1))
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(readFileSync(out), Buffer.from(png, 'base64'))
})

test('paste preserves the existing image when capture fails or is invalid', { skip }, (t) => {
  const previous = Buffer.alloc(150, 2)
  for (const mode of ['fail', 'invalid']) {
    const { out, result } = fixture(t, mode, previous)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /no image on the clipboard/)
    assert.deepEqual(readFileSync(out), previous)
  }
  const { result } = fixture(t, 'fail')
  assert.notEqual(result.status, 0)
})

test('paste retains the platform clipboard fallback', { skip }, (t) => {
  const { out, result } = fixture(t, 'fallback')
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(readFileSync(out), process.platform === 'darwin' ? Buffer.from(tiff, 'hex') : Buffer.from(png, 'base64'))
})
