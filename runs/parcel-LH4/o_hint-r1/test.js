import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as fs from 'fs';
import * as path from 'path';
import {
  createMessageConnection,
  SocketMessageReader,
  SocketMessageWriter,
} from 'vscode-jsonrpc/node';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
let tmpDir;

function pipePath() {
  let name = `lsp-${process.pid}-${Date.now() % 100000}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(tmpDir, name + '.sock');
}

function connectClient(pipe) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipe);
    socket.once('error', reject);
    socket.once('connect', () => {
      socket.removeListener('error', reject);
      resolve(socket);
    });
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  this.timeout(10000);

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lsp-'));
  });

  after(() => {
    try {
      fs.rmSync(tmpDir, {recursive: true, force: true});
    } catch (e) {
      // ignore
    }
  });

  it('resolves with an object exposing a close function', async () => {
    let server = await createServer(pipePath(), () => {});
    try {
      assert.strictEqual(typeof server, 'object');
      assert.strictEqual(typeof server.close, 'function');
    } finally {
      await server.close();
    }
  });

  it('close() returns a promise that resolves when no clients are connected', async () => {
    let server = await createServer(pipePath(), () => {});
    let result = server.close();
    assert.ok(result instanceof Promise);
    assert.strictEqual(await result, undefined);
  });

  it('accepts connections at the given pipe', async () => {
    let pipe = pipePath();
    let server = await createServer(pipe, () => {});
    let socket;
    try {
      socket = await connectClient(pipe);
      assert.ok(socket);
    } finally {
      if (socket) socket.destroy();
      await server.close();
    }
  });

  it('calls setup with a message connection when a client connects', async () => {
    let pipe = pipePath();
    let setupArgs = [];
    let resolveSetup;
    let setupCalled = new Promise(r => (resolveSetup = r));
    let server = await createServer(pipe, connection => {
      setupArgs.push(connection);
      resolveSetup();
    });
    let socket;
    try {
      assert.strictEqual(setupArgs.length, 0);
      socket = await connectClient(pipe);
      await setupCalled;
      assert.strictEqual(setupArgs.length, 1);
      let connection = setupArgs[0];
      assert.strictEqual(typeof connection.sendRequest, 'function');
      assert.strictEqual(typeof connection.onRequest, 'function');
      assert.strictEqual(typeof connection.sendNotification, 'function');
    } finally {
      if (socket) socket.destroy();
      await server.close();
    }
  });

  it('calls setup once per client connection', async () => {
    let pipe = pipePath();
    let count = 0;
    let waiters = [];
    let server = await createServer(pipe, () => {
      count++;
      waiters.forEach(w => w());
    });
    let sockets = [];
    try {
      sockets.push(await connectClient(pipe));
      sockets.push(await connectClient(pipe));
      await new Promise(resolve => {
        if (count >= 2) return resolve();
        waiters.push(() => {
          if (count >= 2) resolve();
        });
      });
      assert.strictEqual(count, 2);
    } finally {
      sockets.forEach(s => s.destroy());
      await server.close();
    }
  });

  it('allows JSON-RPC requests and responses over the pipe', async () => {
    let pipe = pipePath();
    let server = await createServer(pipe, connection => {
      connection.onRequest('echo', params => params);
      connection.onRequest('add', params => params.a + params.b);
    });
    let socket;
    let client;
    try {
      socket = await connectClient(pipe);
      client = createMessageConnection(
        new SocketMessageReader(socket),
        new SocketMessageWriter(socket),
      );
      client.listen();

      let echoed = await client.sendRequest('echo', {hello: 'world'});
      assert.deepStrictEqual(echoed, {hello: 'world'});

      let sum = await client.sendRequest('add', {a: 2, b: 3});
      assert.strictEqual(sum, 5);
    } finally {
      if (client) client.dispose();
      if (socket) socket.destroy();
      await server.close();
    }
  });

  it('delivers notifications from the client to the server setup connection', async () => {
    let pipe = pipePath();
    let received;
    let gotNotification = new Promise(r => (received = r));
    let server = await createServer(pipe, connection => {
      connection.onNotification('ping', params => received(params));
    });
    let socket;
    let client;
    try {
      socket = await connectClient(pipe);
      client = createMessageConnection(
        new SocketMessageReader(socket),
        new SocketMessageWriter(socket),
      );
      client.listen();
      client.sendNotification('ping', {n: 1});
      let params = await gotNotification;
      assert.deepStrictEqual(params, {n: 1});
    } finally {
      if (client) client.dispose();
      if (socket) socket.destroy();
      await server.close();
    }
  });

  it('rejects when the server cannot listen on the pipe', async () => {
    let badPipe =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent\\dir\\x'
        : path.join(tmpDir, 'does-not-exist', 'dir', 'x.sock');
    let error;
    try {
      await createServer(badPipe, () => {});
    } catch (e) {
      error = e;
    }
    assert.ok(error, 'expected createServer to reject');
    assert.ok(error instanceof Error);
  });

  it('rejects when the pipe is already in use by another server', async function () {
    if (process.platform === 'win32') this.skip();
    let pipe = pipePath();
    let server = await createServer(pipe, () => {});
    try {
      let error;
      try {
        await createServer(pipe, () => {});
      } catch (e) {
        error = e;
      }
      assert.ok(error, 'expected second createServer to reject');
      assert.strictEqual(error.code, 'EADDRINUSE');
    } finally {
      await server.close();
    }
  });

  it('stops accepting connections after close()', async () => {
    let pipe = pipePath();
    let server = await createServer(pipe, () => {});
    await server.close();
    let error;
    try {
      let s = await connectClient(pipe);
      s.destroy();
    } catch (e) {
      error = e;
    }
    assert.ok(error, 'expected connection to fail after close');
  });

  it('close() rejects when the server is already closed', async () => {
    let server = await createServer(pipePath(), () => {});
    await server.close();
    let error;
    try {
      await server.close();
    } catch (e) {
      error = e;
    }
    assert.ok(error, 'expected second close to reject');
    assert.ok(error instanceof Error);
  });
});
