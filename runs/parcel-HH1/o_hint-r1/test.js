import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(overrides = {}) {
  return {
    createReadStream: sinon.stub().returns({fake: 'stream'}),
    stat: sinon.stub().resolves({size: 123}),
    realpathSync: sinon.stub().callsFake(p => p),
    ...overrides,
  };
}

describe('summarizeRequest', () => {
  it('uses provided code as content and computes its byte size', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'hello'});
    assert.strictEqual(result.content, 'hello');
    assert.strictEqual(result.size, 5);
    assert.strictEqual(result.isSource, true);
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

  it('does not read from disk when code is provided', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.strictEqual(fs.stat.called, false);
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('creates a read stream and uses stat size when no code is provided', async () => {
    let stream = {fake: 'stream'};
    let fs = makeFs({
      createReadStream: sinon.stub().returns(stream),
      stat: sinon.stub().resolves({size: 4242}),
    });
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.content, stream);
    assert.strictEqual(result.size, 4242);
    assert.strictEqual(result.isSource, true);
    assert(fs.createReadStream.calledWith(filePath));
    assert(fs.stat.calledWith(filePath));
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
    let filePath = path.join(path.sep, 'project', 'lib', 'a.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.isSource, true);
  });

  it('rejects when stat fails and no code is provided', async () => {
    let fs = makeFs({
      stat: sinon.stub().rejects(new Error('ENOENT')),
    });
    let filePath = path.join(path.sep, 'project', 'src', 'missing.js');
    await assert.rejects(() => summarizeRequest(fs, {filePath}), /ENOENT/);
  });
});
