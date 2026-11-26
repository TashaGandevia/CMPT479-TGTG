import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(contents = Buffer.from('hello')) {
  return {
    readFile: sinon.stub().resolves(contents),
    stat: sinon.stub().resolves({size: contents.length}),
    createReadStream: sinon.stub().returns({}),
  };
}

describe('summarizeRequest', () => {
  it('uses the provided code as content and computes its size', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code: 'abc',
    });
    assert.strictEqual(result.content, 'abc');
    assert.strictEqual(result.size, 3);
    assert.strictEqual(result.isSource, true);
  });

  it('computes size in bytes, not characters, for multibyte code', async () => {
    let fs = makeFs();
    let code = 'héllo€';
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code,
    });
    assert.strictEqual(result.content, code);
    assert.strictEqual(result.size, Buffer.byteLength(code));
    assert.notStrictEqual(result.size, code.length);
  });

  it('does not read from the file system when code is provided', async () => {
    let fs = makeFs();
    await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'src', 'index.js'),
      code: 'abc',
    });
    assert.strictEqual(fs.readFile.called, false);
    assert.strictEqual(fs.createReadStream.called, false);
  });

  it('marks files inside node_modules as not source', async () => {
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
    assert.strictEqual(result.size, 3);
  });

  it('marks files in nested node_modules as not source', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(
        path.sep,
        'project',
        'node_modules',
        'a',
        'node_modules',
        'b',
        'index.js',
      ),
      code: 'x',
    });
    assert.strictEqual(result.isSource, false);
  });

  it('treats paths merely containing the text node_modules in a name as source', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'my_node_modules_dir', 'a.js'),
      code: 'x',
    });
    assert.strictEqual(result.isSource, true);
  });

  it('reads from the file system when no code is provided and reports its size', async () => {
    let contents = Buffer.from('hello');
    let fs = makeFs(contents);
    let filePath = path.join(path.sep, 'project', 'src', 'file.js');
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.size, contents.length);
    assert.strictEqual(result.isSource, true);
    assert.ok(result.content != null);
  });

  it('reports isSource false for disk files inside node_modules', async () => {
    let fs = makeFs(Buffer.from('hello'));
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'pkg',
      'file.js',
    );
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.size, 5);
  });

  it('returns only content, size and isSource', async () => {
    let fs = makeFs();
    let result = await summarizeRequest(fs, {
      filePath: path.join(path.sep, 'project', 'a.js'),
      code: 'abc',
    });
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });
});
