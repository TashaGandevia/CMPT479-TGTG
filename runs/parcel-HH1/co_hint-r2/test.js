import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(overrides = {}) {
  return {
    realpathSync: sinon.stub().callsFake(p => p),
    createReadStream: sinon.stub().returns({fake: 'stream'}),
    stat: sinon.stub().resolves({size: 42}),
    ...overrides,
  };
}

describe('summarizeRequest', () => {
  it('uses the provided code as content and computes its size', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'hello world'});
    assert.strictEqual(result.content, 'hello world');
    assert.strictEqual(result.size, Buffer.byteLength('hello world'));
  });

  it('computes size in bytes for multibyte code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo ✓';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('does not read from disk when code is provided', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('handles empty string code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
  });

  it('reads the file from disk when no code is provided', async () => {
    let stream = {fake: 'stream'};
    let fs = makeFs({createReadStream: sinon.stub().returns(stream)});
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.ok(fs.createReadStream.calledWith(filePath));
    assert.strictEqual(result.content, stream);
  });

  it('marks a regular file as source', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, true);
  });

  it('marks a file inside node_modules as not source', async () => {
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
  });

  it('marks a symlinked file (realpath differs) as not source', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'link.js');
    let fs = makeFs({
      realpathSync: sinon
        .stub()
        .returns(path.join(path.sep, 'elsewhere', 'real.js')),
    });
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
  });

  it('returns an object with exactly content, size and isSource', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });
});
