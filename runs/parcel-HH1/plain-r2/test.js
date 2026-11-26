import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(buffer) {
  return {
    readFile: sinon.stub().resolves(buffer),
    stat: sinon.stub().resolves({size: buffer ? buffer.length : 0}),
    createReadStream: sinon.stub(),
  };
}

describe('summarizeRequest', () => {
  it('uses the provided code as content and computes its size', async () => {
    let fs = makeFs(Buffer.from('unused'));
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'hello world'});
    assert.strictEqual(result.content, 'hello world');
    assert.strictEqual(result.size, 11);
    assert.strictEqual(result.isSource, true);
  });

  it('computes size in bytes, not characters, for multibyte code', async () => {
    let fs = makeFs(Buffer.from('unused'));
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo€';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.content, code);
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('reads the file from the file system when no code is provided', async () => {
    let buffer = Buffer.from('console.log(1);');
    let fs = makeFs(buffer);
    let filePath = path.join(path.sep, 'project', 'src', 'file.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.size, buffer.length);
    assert.strictEqual(result.isSource, true);
    assert.strictEqual(result.content.toString(), 'console.log(1);');
  });

  it('marks files inside node_modules as not source', async () => {
    let fs = makeFs(Buffer.from('x'));
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'lib',
      'index.js',
    );
    let result = await summarizeRequest(fs, {filePath, code: 'module.exports = 1;'});
    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.content, 'module.exports = 1;');
    assert.strictEqual(result.size, Buffer.byteLength('module.exports = 1;'));
  });

  it('marks files not in node_modules as source', async () => {
    let fs = makeFs(Buffer.from('x'));
    let filePath = path.join(path.sep, 'project', 'my_node_modules_dir', 'a.js');
    let result = await summarizeRequest(fs, {filePath, code: 'a'});
    assert.strictEqual(result.isSource, true);
  });

  it('returns an object with exactly content, size and isSource', async () => {
    let fs = makeFs(Buffer.from('x'));
    let filePath = path.join(path.sep, 'project', 'a.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
    assert.strictEqual(result.size, 0);
    assert.strictEqual(result.content, '');
  });
});
