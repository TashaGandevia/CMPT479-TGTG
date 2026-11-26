import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(overrides = {}) {
  let stream = {fake: 'stream'};
  let fs = {
    createReadStream: sinon.stub().returns(stream),
    stat: sinon.stub().resolves({size: 42}),
    realpathSync: sinon.stub().callsFake(p => p),
    realpath: sinon.stub().callsFake(async p => p),
    _stream: stream,
    ...overrides,
  };
  return fs;
}

describe('summarizeRequest', () => {
  it('uses provided code as content and computes its byte size', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'hello'});
    assert.strictEqual(result.content, 'hello');
    assert.strictEqual(result.size, 5);
    assert.strictEqual(result.isSource, true);
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('computes size in bytes, not characters, for multi-byte code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo€';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.content, code);
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('handles empty code string as provided code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
  });

  it('reads from the file system when no code is given', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.content, fs._stream);
    assert.strictEqual(result.size, 42);
    assert.strictEqual(result.isSource, true);
    assert.ok(fs.createReadStream.calledWith(filePath));
    assert.ok(fs.stat.calledWith(filePath));
  });

  it('marks files inside node_modules as not source', async () => {
    let fs = makeFs();
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'index.js',
    );
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.content, 'x');
    assert.strictEqual(result.size, 1);
  });

  it('marks files not in node_modules as source', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'lib', 'node_modules_like.js');
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, true);
  });

  it('returns only content, size and isSource', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'a.js');
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });

  it('rejects when stat fails and no code is given', async () => {
    let fs = makeFs({
      stat: sinon.stub().rejects(new Error('ENOENT')),
    });
    let filePath = path.join(path.sep, 'project', 'src', 'missing.js');
    await assert.rejects(() => summarizeRequest(fs, {filePath}), /ENOENT/);
  });
});
