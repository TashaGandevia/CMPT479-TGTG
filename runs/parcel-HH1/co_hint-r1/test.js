import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs() {
  return {
    realpathSync: sinon.spy(p => p),
    readFile: sinon.stub().rejects(new Error('readFile should not be needed')),
    createReadStream: sinon.stub().throws(new Error('stream should not be needed')),
    stat: sinon.stub().rejects(new Error('stat should not be needed')),
  };
}

describe('summarizeRequest', () => {
  it('returns the provided code as content', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'console.log(1);'});
    assert.strictEqual(result.content, 'console.log(1);');
  });

  it('computes size as the byte length of the code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo wörld ✓';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.size, Buffer.byteLength(code));
  });

  it('size is 0 for empty code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.size, 0);
    assert.strictEqual(result.content, '');
  });

  it('marks regular project files as source', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'a'});
    assert.strictEqual(result.isSource, true);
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
    let result = await summarizeRequest(fs, {filePath, code: 'a'});
    assert.strictEqual(result.isSource, false);
  });

  it('returns exactly content, size and isSource', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
    assert.deepStrictEqual(result, {content: 'abc', size: 3, isSource: true});
  });

  it('does not treat a file merely named like node_modules as a dependency', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'node_modules.js');
    let result = await summarizeRequest(fs, {filePath, code: 'a'});
    assert.strictEqual(result.isSource, true);
  });
});
