import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(files = {}) {
  let readFile = sinon.spy(async (p, enc) => {
    if (!(p in files)) throw new Error('ENOENT: ' + p);
    return enc ? files[p] : Buffer.from(files[p]);
  });
  let readFileSync = sinon.spy((p, enc) => {
    if (!(p in files)) throw new Error('ENOENT: ' + p);
    return enc ? files[p] : Buffer.from(files[p]);
  });
  return {
    readFile,
    readFileSync,
    realpath: sinon.spy(async p => p),
    realpathSync: sinon.spy(p => p),
    stat: sinon.spy(async p => ({size: Buffer.byteLength(files[p] || '')})),
    statSync: sinon.spy(p => ({size: Buffer.byteLength(files[p] || '')})),
    exists: sinon.spy(async p => p in files),
    existsSync: sinon.spy(p => p in files),
  };
}

describe('summarizeRequest', () => {
  it('uses provided code as content', async () => {
    let fs = makeFs();
    let filePath = path.join('/project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'let a = 1;'});
    assert.strictEqual(result.content, 'let a = 1;');
  });

  it('computes size in bytes of provided code', async () => {
    let fs = makeFs();
    let filePath = path.join('/project', 'src', 'index.js');
    let code = 'héllo ✓';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('handles empty code string', async () => {
    let fs = makeFs();
    let filePath = path.join('/project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
  });

  it('marks regular project files as source', async () => {
    let fs = makeFs();
    let filePath = path.join('/project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, true);
  });

  it('marks files inside node_modules as not source', async () => {
    let fs = makeFs();
    let filePath = path.join('/project', 'node_modules', 'foo', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
  });

  it('marks nested node_modules files as not source', async () => {
    let fs = makeFs();
    let filePath = path.join(
      '/project',
      'node_modules',
      'a',
      'node_modules',
      'b',
      'lib.js',
    );
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
  });

  it('returns only content, size and isSource keys', async () => {
    let fs = makeFs();
    let filePath = path.join('/project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });

  it('does not read from disk when code is provided', async () => {
    let fs = makeFs({});
    let filePath = path.join('/project', 'src', 'missing.js');
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.strictEqual(result.size, 3);
    assert.strictEqual(fs.readFile.called, false);
  });

  it('reads source file from disk when no code is provided', async () => {
    let filePath = path.join('/project', 'src', 'index.js');
    let fs = makeFs({[filePath]: 'console.log(1);'});
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.size, Buffer.byteLength('console.log(1);'));
    assert.strictEqual(result.isSource, true);
    assert.ok(result.content != null);
  });
});
