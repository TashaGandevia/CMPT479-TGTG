import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(overrides = {}) {
  return {
    readFile: sinon.stub().resolves(Buffer.from('file contents')),
    createReadStream: sinon.stub().returns({fake: 'stream'}),
    stat: sinon.stub().resolves({size: 13}),
    realpath: sinon.stub().callsFake(async p => p),
    realpathSync: sinon.stub().callsFake(p => p),
    ...overrides,
  };
}

describe('summarizeRequest', () => {
  it('returns the provided code as content', async () => {
    let fs = makeFs();
    let code = 'console.log("hello");';
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code,
    });
    assert.strictEqual(result.content, code);
  });

  it('computes size as the byte length of the provided code', async () => {
    let fs = makeFs();
    let code = 'héllo wörld ✓';
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code,
    });
    assert.strictEqual(result.size, Buffer.byteLength(code));
  });

  it('handles an empty string of code', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'empty.js'),
      code: '',
    });
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
  });

  it('does not read from the file system when code is provided', async () => {
    let fs = makeFs();
    await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code: 'abc',
    });
    assert(fs.readFile.notCalled);
    assert(fs.createReadStream.notCalled);
  });

  it('marks a file outside node_modules as source', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code: 'abc',
    });
    assert.strictEqual(result.isSource, true);
  });

  it('marks a file inside node_modules as not source', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(
        path.sep,
        'project',
        'node_modules',
        'foo',
        'index.js',
      ),
      code: 'abc',
    });
    assert.strictEqual(result.isSource, false);
  });

  it('returns exactly the content, size and isSource keys', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code: 'abc',
    });
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });

  it('returns a promise', () => {
    let fs = makeFs();
    let p = summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code: 'abc',
    });
    assert(p instanceof Promise);
    return p;
  });
});
