import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs({size = 10, realpath = null} = {}) {
  const stream = {fake: 'stream'};
  return {
    stream,
    createReadStream: sinon.stub().returns(stream),
    stat: sinon.stub().resolves({size}),
    realpathSync: sinon.stub().callsFake(p => (realpath != null ? realpath : p)),
  };
}

describe('summarizeRequest', () => {
  it('uses the provided code as content and its byte length as size', async () => {
    const fs = makeFs();
    const filePath = path.join(path.sep, 'project', 'src', 'index.js');
    const result = await summarizeRequest(fs, {filePath, code: 'héllo'});
    assert.strictEqual(result.content, 'héllo');
    assert.strictEqual(result.size, Buffer.byteLength('héllo'));
    assert.strictEqual(result.isSource, true);
    assert.strictEqual(fs.createReadStream.called, false);
    assert.strictEqual(fs.stat.called, false);
  });

  it('treats an empty string code as provided code', async () => {
    const fs = makeFs();
    const filePath = path.join(path.sep, 'project', 'src', 'index.js');
    const result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('streams the file and uses stat size when no code is provided', async () => {
    const fs = makeFs({size: 1234});
    const filePath = path.join(path.sep, 'project', 'src', 'index.js');
    const result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.content, fs.stream);
    assert.strictEqual(result.size, 1234);
    assert.strictEqual(result.isSource, true);
    assert(fs.createReadStream.calledOnceWithExactly(filePath));
    assert(fs.stat.calledOnceWithExactly(filePath));
  });

  it('reports isSource false for files inside node_modules', async () => {
    const fs = makeFs();
    const filePath = path.join(path.sep, 'project', 'node_modules', 'foo', 'index.js');
    const result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
  });

  it('uses the realpath of the file to determine isSource', async () => {
    const real = path.join(path.sep, 'project', 'node_modules', 'foo', 'index.js');
    const fs = makeFs({realpath: real});
    const filePath = path.join(path.sep, 'project', 'src', 'link.js');
    const result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
    assert(fs.realpathSync.calledWith(filePath));
  });

  it('reports isSource true when a node_modules symlink resolves to a source path', async () => {
    const real = path.join(path.sep, 'project', 'packages', 'foo', 'index.js');
    const fs = makeFs({realpath: real});
    const filePath = path.join(path.sep, 'project', 'node_modules', 'foo', 'index.js');
    const result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, true);
  });

  it('returns only content, size and isSource', async () => {
    const fs = makeFs();
    const filePath = path.join(path.sep, 'project', 'src', 'a.js');
    const result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), ['content', 'isSource', 'size']);
  });

  it('rejects if stat fails when reading from disk', async () => {
    const fs = makeFs();
    fs.stat = sinon.stub().rejects(new Error('ENOENT'));
    const filePath = path.join(path.sep, 'project', 'src', 'missing.js');
    await assert.rejects(() => summarizeRequest(fs, {filePath}), /ENOENT/);
  });
});
