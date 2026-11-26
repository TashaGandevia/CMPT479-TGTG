import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(files = {}) {
  return {
    readFile: sinon.spy(async (p, enc) => {
      if (!(p in files)) {
        throw new Error('ENOENT: ' + p);
      }
      return files[p];
    }),
    realpathSync: sinon.spy(p => p),
    realpath: sinon.spy(async p => p),
  };
}

describe('summarizeRequest', () => {
  it('uses provided code as content without reading from disk', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'let a = 1;'});
    assert.strictEqual(result.content, 'let a = 1;');
    assert.strictEqual(result.size, Buffer.byteLength('let a = 1;'));
    assert.strictEqual(fs.readFile.called, false);
  });

  it('computes size in bytes for multibyte provided code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo ✓ 😀';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.content, code);
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('treats an empty string code as provided code', async () => {
    let fs = makeFs({});
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
    assert.strictEqual(fs.readFile.called, false);
  });

  it('reads the file from disk as utf8 when no code is provided', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let fs = makeFs({[filePath]: 'const x = "ü";'});
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(fs.readFile.callCount, 1);
    assert.strictEqual(fs.readFile.firstCall.args[0], filePath);
    assert.strictEqual(fs.readFile.firstCall.args[1], 'utf8');
    assert.strictEqual(result.content, 'const x = "ü";');
    assert.strictEqual(result.size, Buffer.byteLength('const x = "ü";'));
  });

  it('marks files outside node_modules as source', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, true);
  });

  it('marks files inside node_modules as not source', async () => {
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'index.js',
    );
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
  });

  it('marks files in nested node_modules as not source', async () => {
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'node_modules',
      'bar',
      'lib.js',
    );
    let fs = makeFs({[filePath]: 'module.exports = 1;'});
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.content, 'module.exports = 1;');
  });

  it('does not treat names merely containing node_modules as non-source', async () => {
    let filePath = path.join(path.sep, 'project', 'my_node_modules_dir', 'a.js');
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, true);
  });

  it('returns exactly content, size and isSource', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'a.js');
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
    assert.strictEqual(result.size, 3);
  });

  it('rejects when the file cannot be read and no code is given', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'missing.js');
    let fs = makeFs({});
    await assert.rejects(() => summarizeRequest(fs, {filePath}), /ENOENT/);
  });
});
