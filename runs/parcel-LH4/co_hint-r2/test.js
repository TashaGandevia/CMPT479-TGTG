import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import {
  createMessageConnection,
  SocketMessageReader,
  SocketMessageWriter,
} from 'vscode-jsonrpc/node';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function uniquePipeName() {
  let name = `parcel-lh4-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), `${name}.sock`);
}

function connectClient(pipeName) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipeName);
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
  this.timeout(5000);

  let servers = [];
  let sockets = [];
  let pipes = [];

  function newPipe() {
    let p = uniquePipeName();
    pipes.push(p);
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
    for (let p of pipes) {
      if (process.platform !== 'win32') {
        try {
          fs.unlinkSync(p);
        } catch (e) {
          // ignore
        }
      }
    }
    pipes = [];
  });

  it('resolves with an object exposing a close function', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    servers.push(server);

    assert.strictEqual(typeof server, 'object');
    assert.strictEqual(typeof server.close, 'function');
  });

  it('accepts client connections on the given pipe', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    servers.push(server);

    let socket = await connectClient(pipe);
    sockets.push(socket);
    assert.ok(socket.writable);
  });

  it('calls setup with a connection for each client that connects', async () => {
    let pipe = newPipe();
    let connections = [];
    let server = await createServer(pipe, connection => {
      connections.push(connection);
    });
    servers.push(server);

    sockets.push(await connectClient(pipe));
    await waitFor(() => connections.length === 1);
    sockets.push(await connectClient(pipe));
    await waitFor(() => connections.length === 2);

    assert.strictEqual(connections.length, 2);
    assert.notStrictEqual(connections[0], connections[1]);
    for (let c of connections) {
      assert.strictEqual(typeof c.sendRequest, 'function');
      assert.strictEqual(typeof c.onRequest, 'function');
    }
  });

  it('provides a working, listening JSON-RPC connection to setup', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, connection => {
      connection.onRequest('ping', params => `pong:${params.value}`);
    });
    servers.push(server);

    let socket = await connectClient(pipe);
    sockets.push(socket);
    let client = createMessageConnection(
      new SocketMessageReader(socket),
      new SocketMessageWriter(socket),
    );
    client.listen();

    let result = await client.sendRequest('ping', {value: 42});
    assert.strictEqual(result, 'pong:42');
    client.dispose();
  });

  it('delivers notifications from the client to the server connection', async () => {
    let pipe = newPipe();
    let received = [];
    let server = await createServer(pipe, connection => {
      connection.onNotification('note', params => {
        received.push(params);
      });
    });
    servers.push(server);

    let socket = await connectClient(pipe);
    sockets.push(socket);
    let client = createMessageConnection(
      new SocketMessageReader(socket),
      new SocketMessageWriter(socket),
    );
    client.listen();
    client.sendNotification('note', {a: 1});

    await waitFor(() => received.length === 1);
    assert.deepStrictEqual(received[0], {a: 1});
    client.dispose();
  });

  it('rejects when the pipe cannot be listened on', async () => {
    let bad =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent\\dir\\x'
        : path.join(os.tmpdir(), `no-such-dir-${Date.now()}`, 'x.sock');

    let setupCalled = false;
    await assert.rejects(
      createServer(bad, () => {
        setupCalled = true;
      }),
    );
    assert.strictEqual(setupCalled, false);
  });

  it('rejects when the pipe is already in use', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    servers.push(server);

    await assert.rejects(
      createServer(pipe, () => {}),
      err => err && err.code === 'EADDRINUSE',
    );
  });

  it('close() resolves and stops accepting new connections', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});

    let result = await server.close();
    assert.strictEqual(result, undefined);

    await assert.rejects(connectClient(pipe));
  });

  it('close() waits for existing connections to end before resolving', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    let socket = await connectClient(pipe);
    sockets.push(socket);

    let closed = false;
    let closePromise = server.close().then(() => {
      closed = true;
    });

    await new Promise(r => setTimeout(r, 50));
    assert.strictEqual(closed, false);

    socket.destroy();
    await closePromise;
    assert.strictEqual(closed, true);
  });

  it('close() rejects if the server is already closed', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    await server.close();

    await assert.rejects(server.close(), err => err instanceof Error);
  });

  it('allows a new server to listen on the pipe after closing', async () => {
    let pipe = newPipe();
    let first = await createServer(pipe, () => {});
    await first.close();

    let second = await createServer(pipe, () => {});
    servers.push(second);
    let socket = await connectClient(pipe);
    sockets.push(socket);
    assert.ok(socket.writable);
  });
});
