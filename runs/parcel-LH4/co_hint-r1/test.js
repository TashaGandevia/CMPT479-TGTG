import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import sinon from 'sinon';
import {
  createMessageConnection,
  SocketMessageReader,
  SocketMessageWriter,
} from 'vscode-jsonrpc/node';

import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function uniquePipePath() {
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}`;
  }
  return path.join(
    os.tmpdir(),
    `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}.sock`,
  );
}

function connectClient(pipePath) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipePath);
    socket.once('error', reject);
    socket.once('connect', () => {
      socket.removeListener('error', reject);
      resolve(socket);
    });
  });
}

function waitFor(predicate, timeout = 2000) {
  return new Promise((resolve, reject) => {
    let start = Date.now();
    (function check() {
      if (predicate()) return resolve();
      if (Date.now() - start > timeout) {
        return reject(new Error('Timed out waiting for condition'));
      }
      setTimeout(check, 5);
    })();
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  let servers = [];
  let sockets = [];
  let paths = [];

  function newPath() {
    let p = uniquePipePath();
    paths.push(p);
    return p;
  }

  afterEach(async () => {
    for (let s of sockets) {
      s.destroy();
    }
    sockets = [];
    for (let server of servers) {
      try {
        await server.close();
      } catch (e) {
        // already closed
      }
    }
    servers = [];
    for (let p of paths) {
      try {
        fs.unlinkSync(p);
      } catch (e) {
        // ignore
      }
    }
    paths = [];
  });

  it('resolves with an object exposing a close function', async () => {
    let server = await createServer(newPath(), () => {});
    servers.push(server);
    assert.strictEqual(typeof server.close, 'function');
  });

  it('listens on the given pipe path so clients can connect', async () => {
    let p = newPath();
    let server = await createServer(p, () => {});
    servers.push(server);

    let socket = await connectClient(p);
    sockets.push(socket);
    assert.strictEqual(socket.remoteAddress === undefined || true, true);
  });

  it('does not call setup until a client connects', async () => {
    let setup = sinon.spy();
    let server = await createServer(newPath(), setup);
    servers.push(server);
    await new Promise(r => setTimeout(r, 20));
    assert.strictEqual(setup.callCount, 0);
  });

  it('calls setup with a message connection when a client connects', async () => {
    let p = newPath();
    let setup = sinon.spy();
    let server = await createServer(p, setup);
    servers.push(server);

    sockets.push(await connectClient(p));
    await waitFor(() => setup.callCount === 1);

    assert.strictEqual(setup.callCount, 1);
    let connection = setup.firstCall.args[0];
    assert.strictEqual(typeof connection.sendRequest, 'function');
    assert.strictEqual(typeof connection.onRequest, 'function');
    assert.strictEqual(typeof connection.sendNotification, 'function');
  });

  it('calls setup once per connected client', async () => {
    let p = newPath();
    let setup = sinon.spy();
    let server = await createServer(p, setup);
    servers.push(server);

    sockets.push(await connectClient(p));
    sockets.push(await connectClient(p));
    await waitFor(() => setup.callCount === 2);
    assert.strictEqual(setup.callCount, 2);
    assert.notStrictEqual(
      setup.firstCall.args[0],
      setup.secondCall.args[0],
    );
  });

  it('wires the connection to the socket so requests round-trip', async () => {
    let p = newPath();
    let server = await createServer(p, connection => {
      connection.onRequest('ping', params => ({pong: params}));
    });
    servers.push(server);

    let socket = await connectClient(p);
    sockets.push(socket);
    let client = createMessageConnection(
      new SocketMessageReader(socket),
      new SocketMessageWriter(socket),
    );
    client.listen();

    let result = await client.sendRequest('ping', 'hello');
    assert.deepStrictEqual(result, {pong: 'hello'});
    client.dispose();
  });

  it('delivers notifications from the client to the server connection', async () => {
    let p = newPath();
    let received = [];
    let server = await createServer(p, connection => {
      connection.onNotification('note', params => {
        received.push(params);
      });
    });
    servers.push(server);

    let socket = await connectClient(p);
    sockets.push(socket);
    let client = createMessageConnection(
      new SocketMessageReader(socket),
      new SocketMessageWriter(socket),
    );
    client.listen();
    client.sendNotification('note', {a: 1});

    await waitFor(() => received.length === 1);
    assert.deepStrictEqual(received, [{a: 1}]);
    client.dispose();
  });

  it('rejects when the pipe cannot be listened on', async () => {
    let bad = path.join(
      os.tmpdir(),
      `parcel-nonexistent-dir-${process.pid}-${Date.now()}`,
      'nested',
      'x.sock',
    );
    if (process.platform === 'win32') {
      bad = '\\\\.\\invalid\\pipe\\name';
    }
    await assert.rejects(createServer(bad, () => {}), err => {
      assert.ok(err instanceof Error);
      return true;
    });
  });

  it('rejects when the pipe is already in use', async () => {
    let p = newPath();
    let server = await createServer(p, () => {});
    servers.push(server);

    await assert.rejects(createServer(p, () => {}), err => {
      assert.strictEqual(err.code, 'EADDRINUSE');
      return true;
    });
  });

  it('close() resolves and stops accepting connections', async () => {
    let p = newPath();
    let server = await createServer(p, () => {});
    await server.close();

    await assert.rejects(connectClient(p));
  });

  it('close() returns a promise', async () => {
    let server = await createServer(newPath(), () => {});
    let result = server.close();
    assert.ok(result instanceof Promise);
    await result;
  });

  it('close() rejects if the server is already closed', async () => {
    let server = await createServer(newPath(), () => {});
    await server.close();
    await assert.rejects(server.close(), err => {
      assert.ok(err instanceof Error);
      assert.strictEqual(err.code, 'ERR_SERVER_NOT_RUNNING');
      return true;
    });
  });

  it('close() waits for existing connections to end', async () => {
    let p = newPath();
    let setup = sinon.spy();
    let server = await createServer(p, setup);

    let socket = await connectClient(p);
    sockets.push(socket);
    await waitFor(() => setup.callCount === 1);

    let closed = false;
    let closing = server.close().then(() => {
      closed = true;
    });
    await new Promise(r => setTimeout(r, 30));
    assert.strictEqual(closed, false);

    socket.destroy();
    await closing;
    assert.strictEqual(closed, true);
  });
});
