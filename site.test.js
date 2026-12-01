import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const root = new URL('./', import.meta.url);
const site = new URL('https://sid3github.github.io/receipts/');
const repo = 'https://github.com/sid3github/receipts';
const read = path => readFile(new URL(path, root), 'utf8');
const html = await read('index.html');
const readme = await read('README.md');
const links = [...html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)].map(match => match[1]);

test('published URLs use the intended GitHub Pages domain and repository', async () => {
  const demo = readme.match(/^\*\*Live demo:\*\* \[[^\]]+\]\(([^)]+)\)/m);
  assert.ok(demo, 'README must link to the live demo');
  assert.equal(demo[1], site.href);
  for (const link of links.filter(link => /^https?:/.test(link))) assert.equal(link, repo);
  assert.doesNotMatch(html, /\b(?:href|src)=["'](?:https?:\/\/(?:localhost|127\.0\.0\.1)|\/(?!\/))/);
  await assert.rejects(stat(new URL('CNAME', root)), { code: 'ENOENT' }, 'No custom domain is configured');
});

test('browser assets and module imports resolve under the /receipts/ project path', async () => {
  const assets = links.filter(link => !/^(?:#|data:|https?:)/.test(link)).map(path => ['index.html', path]);
  assert.ok(assets.some(([, path]) => path === './app.js'), 'Page must load the browser app');
  assert.ok(assets.some(([, path]) => path === './style.css'), 'Page must load its styles');
  for (const file of ['app.js', 'checker.js', 'cases.js']) {
    const source = await read(file);
    for (const match of source.matchAll(/\b(?:from\s*|import\s*)['"]([^'"]+)['"]/g)) assets.push([file, match[1]]);
  }
  for (const [file, path] of assets) {
    assert.ok(path.startsWith('./'), `${file}: ${path} must be project-relative`);
    const published = new URL(path, new URL(file, site));
    assert.equal(published.origin, site.origin);
    assert.ok(published.pathname.startsWith(site.pathname), `${path} escapes /receipts/`);
    await stat(new URL(path, new URL(file, root)));
  }
});

test('README screenshot points to an existing PNG image', async () => {
  const screenshot = readme.match(/!\[[^\]]*\]\((docs\/[^)]+)\)/);
  assert.ok(screenshot, 'README must include a local screenshot');
  const bytes = await readFile(new URL(screenshot[1], root));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.ok(bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0, 'Screenshot must have nonzero dimensions');
});
