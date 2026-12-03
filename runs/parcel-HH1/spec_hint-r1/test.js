import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

describe('summarizeRequest', () => {
  it('uses the provided code as content and computes its byte size', async () => {
    let fs = {
      stat: sinon.stub().resolves({size: 999}),
      createReadStream: sinon.stub().returns({}),
    };
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'console.log("hi");';

    let result = await summarizeRequest(fs, {filePath, code});

    assert.strictEqual(result.content, code);
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.strictEqual(result.isSource, true);
    assert.strictEqual(fs.stat.called, false);
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('computes size in bytes, not characters, for multi-byte code', async () => {
    let fs = {
      stat: sinon.stub().resolves({size: 0}),
      createReadStream: sinon.stub().returns({}),
    };
    let filePath = path.join(path.sep, 'project', 'src', 'a.js');
    let code = 'héllo ✓';

    let result = await summarizeRequest(fs, {filePath, code});

    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('handles empty string code', async () => {
    let fs = {
      stat: sinon.stub().resolves({size: 5}),
      createReadStream: sinon.stub().returns({}),
    };
    let filePath = path.join(path.sep, 'project', 'src', 'empty.js');

    let result = await summarizeRequest(fs, {filePath, code: ''});

    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
    assert.strictEqual(result.isSource, true);
  });

  it('marks files inside node_modules as not source', async () => {
    let fs = {
      stat: sinon.stub().resolves({size: 1}),
      createReadStream: sinon.stub().returns({}),
    };
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'lib',
      'index.js',
    );

    let result = await summarizeRequest(fs, {filePath, code: 'x'});

    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.content, 'x');
    assert.strictEqual(result.size, 1);
  });

  it('treats paths that merely contain "node_modules" in a name as source', async () => {
    let fs = {
      stat: sinon.stub().resolves({size: 1}),
      createReadStream: sinon.stub().returns({}),
    };
    let filePath = path.join(path.sep, 'project', 'my_node_modules_x', 'a.js');

    let result = await summarizeRequest(fs, {filePath, code: 'abc'});

    assert.strictEqual(result.isSource, true);
  });

  it('reads from the file system when no code is given', async () => {
    let stream = {fake: 'stream'};
    let fs = {
      stat: sinon.stub().resolves({size: 42}),
      createReadStream: sinon.stub().returns(stream),
      readFile: sinon.stub().resolves(Buffer.alloc(42)),
    };
    let filePath = path.join(path.sep, 'project', 'src', 'file.js');

    let result = await summarizeRequest(fs, {filePath});

    assert.strictEqual(result.size, 42);
    assert.strictEqual(result.isSource, true);
    assert.ok(result.content != null);
  });

  it('returns an object with exactly content, size and isSource', async () => {
    let fs = {
      stat: sinon.stub().resolves({size: 1}),
      createReadStream: sinon.stub().returns({}),
    };
    let filePath = path.join(path.sep, 'p', 'a.js');

    let result = await summarizeRequest(fs, {filePath, code: 'a'});

    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });
});
