import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(contents) {
  return {
    readFile: sinon.stub().resolves(contents),
  };
}

describe('summarizeRequest', () => {
  it('uses provided code as content without reading from disk', async () => {
    let fs = makeFs(Buffer.from('disk'));
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'let a = 1;'});
    assert.strictEqual(result.content, 'let a = 1;');
    assert.strictEqual(result.size, Buffer.byteLength('let a = 1;'));
    assert.strictEqual(fs.readFile.called, false);
  });

  it('computes size in bytes for multi-byte code', async () => {
    let fs = makeFs(Buffer.from(''));
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo €';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('reads the file from disk when no code is provided', async () => {
    let buf = Buffer.from('file contents');
    let fs = makeFs(buf);
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.ok(fs.readFile.calledOnce);
    assert.strictEqual(fs.readFile.firstCall.args[0], filePath);
    assert.strictEqual(result.content, buf);
    assert.strictEqual(result.size, buf.length);
  });

  it('treats an empty string code as provided code', async () => {
    let fs = makeFs(Buffer.from('disk'));
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
    assert.strictEqual(fs.readFile.called, false);
  });

  it('marks regular project files as source', async () => {
    let fs = makeFs(Buffer.from('x'));
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.isSource, true);
  });

  it('marks files inside node_modules as not source', async () => {
    let fs = makeFs(Buffer.from('x'));
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'index.js',
    );
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.isSource, false);
  });

  it('returns exactly content, size and isSource', async () => {
    let fs = makeFs(Buffer.from('x'));
    let filePath = path.join(path.sep, 'project', 'a.js');
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });

  it('propagates errors from reading the file', async () => {
    let fs = {readFile: sinon.stub().rejects(new Error('ENOENT'))};
    let filePath = path.join(path.sep, 'project', 'missing.js');
    await assert.rejects(() => summarizeRequest(fs, {filePath}), /ENOENT/);
  });
});
