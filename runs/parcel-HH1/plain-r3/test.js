import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(size = 42) {
  let stream = {fake: 'stream'};
  return {
    stream,
    createReadStream: sinon.stub().returns(stream),
    stat: sinon.stub().resolves({size}),
  };
}

describe('summarizeRequest', () => {
  it('returns provided code as content with its byte size', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'hello'});
    assert.strictEqual(result.content, 'hello');
    assert.strictEqual(result.size, 5);
    assert.strictEqual(result.isSource, true);
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('computes size in bytes for multi-byte code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo€';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.content, code);
    assert.strictEqual(result.size, Buffer.byteLength(code));
  });

  it('handles empty string code without reading from disk', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('reads from the file system when no code is given', async () => {
    let fs = makeFs(123);
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.content, fs.stream);
    assert.strictEqual(result.size, 123);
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

  it('marks node_modules files as not source when reading from disk', async () => {
    let fs = makeFs(10);
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'index.js',
    );
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.size, 10);
  });

  it('returns only content, size and isSource', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'a.js');
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });
});
