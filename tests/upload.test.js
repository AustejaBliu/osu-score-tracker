const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkScreenshot, screenshotPath } = require('../src/services/upload');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0]);
const fake = (buffer) => ({ file: { buffer, size: buffer.length } });

test('PNG ir JPG priimami pagal turinį', () => {
  assert.equal(checkScreenshot(fake(PNG)), null);
  assert.equal(checkScreenshot(fake(JPG)), null);
});

test('kiti failai atmetami, net jei pervadinti į .png', () => {
  assert.ok(checkScreenshot(fake(Buffer.from('<script>alert(1)</script>'))));
  assert.ok(checkScreenshot(fake(Buffer.from('GIF89a......'))));
});

test('failo nėra – ne klaida (nuotrauka nebūtina)', () => {
  assert.equal(checkScreenshot({}), null);
});

test('kelias: priimami tik sugeneruoti vardai (apsauga nuo ../)', () => {
  assert.ok(screenshotPath('3f2b8c1e-1234-4abc-9def-0123456789ab.png'));
  assert.equal(screenshotPath('../../database/app.sqlite'), null);
  assert.equal(screenshotPath('foo.png'), null);
  assert.equal(screenshotPath(null), null);
});
