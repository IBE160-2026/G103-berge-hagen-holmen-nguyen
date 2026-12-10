const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('required project files exist', () => {
  const requiredFiles = [
    'package.json',
    'vercel.json',
    'server/server.js',
    'public/app.html',
    'public/m.html'
  ];

  for (const file of requiredFiles) {
    assert.equal(
      fs.existsSync(path.join(root, file)),
      true,
      `Missing required file: ${file}`
    );
  }
});

test('package.json is valid JSON', () => {
  const packagePath = path.join(root, 'package.json');
  const data = JSON.parse(fs.readFileSync(packagePath, 'utf8'));

  assert.ok(data.name, 'package.json should contain a project name');
});
