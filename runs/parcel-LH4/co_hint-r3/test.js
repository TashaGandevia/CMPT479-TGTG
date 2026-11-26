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
function pipePath() {
  let name = `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), `${name}.sock`);
}

function connectClient(file, sockets) {
  return new Promise((resolve, reject) => {
    let socket = net.createConnection(file);
    sockets.push(socket);
    socket.once('error', reject);
    socket.once('connect', () => {
      socket.removeListener('error', reject);
      let connection = createMessageConnection(
        new SocketMessageReader(socket),
        new SocketMessageWriter(socket),
      );
      connection.listen();
      resolve({socket, connection});
    });
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  this.timeout(10000);

  let sockets;
  let servers;

  beforeEach(() => {
    sockets = [];
    servers = [];
  });

  afterEach(async () => {
    for (let s of sockets) s.destroy();
    for (let srv of servers) {
      try {
        await srv.close();
      } catch (e) {
        // already closed
      }
    }
  });

  it('resolves with an object exposing a close function', async () => {
    let file = pipePath();
    let server = await createServer(file, () => {});
    servers.push(server);
    assert.strictEqual(typeof server.close, 'function');
  });

  it('listens on the given pipe so clients can connect', async () => {
    let file = pipePath();
    let server = await createServer(file, () => {});
    servers.push(server);
    let {socket} = await connectClient(file, sockets);
    assert.ok(socket);
  });

  it('calls setup with a listening message connection when a client connects', async () => {
    let file = pipePath();
    let setupConnections = [];
    let server = await createServer(file, connection => {
      setupConnections.push(connection);
      connection.onRequest('ping', params => ({pong: params}));
    });
    servers.push(server);

    assert.strictEqual(setupConnections.length, 0);

    let {connection} = await connectClient(file, sockets);
    let result = await connection.sendRequest('ping', {a: 1});

    assert.strictEqual(setupConnections.length, 1);
    assert.deepStrictEqual(result, {pong: {a: 1}});
  });

  it('calls setup once per client connection', async () => {
    let file = pipePath();
    let count = 0;
    let server = await createServer(file, connection => {
      count++;
      connection.onRequest('id', () => count);
    });
    servers.push(server);

    let c1 = await connectClient(file, sockets);
    let c2 = await connectClient(file, sockets);
    await c1.connection.sendRequest('id');
    await c2.connection.sendRequest('id');

    assert.strictEqual(count, 2);
  });

  it('delivers notifications from the client to the server connection', async () => {
    let file = pipePath();
    let received = new Promise(resolve => {
      createServer(file, connection => {
        connection.onNotification('hello', p => resolve(p));
      }).then(s => servers.push(s));
    });
    // wait until the server is listening
    for (let i = 0; i < 100 && !servers.length; i++) {
      await new Promise(r => setTimeout(r, 10));
    }
    let {connection} = await connectClient(file, sockets);
    connection.sendNotification('hello', {x: 42});
    assert.deepStrictEqual(await received, {x: 42});
  });

  it('close() resolves and stops accepting new connections', async () => {
    let file = pipePath();
    let server = await createServer(file, () => {});
    await server.close();

    await assert.rejects(connectClient(file, sockets));
  });

  it('close() rejects if the server is already closed', async () => {
    let file = pipePath();
    let server = await createServer(file, () => {});
    await server.close();
    await assert.rejects(server.close());
  });

  it('rejects if the server fails to listen', async () => {
    let file =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent-dir\\x\\y'
        : path.join(os.tmpdir(), `no-such-dir-${Date.now()}`, 'x.sock');
    await assert.rejects(createServer(file, () => {}), err => {
      assert.ok(err instanceof Error);
      return true;
    });
  });

  it('rejects when the pipe address is already in use', async () => {
    if (process.platform === 'win32') return;
    let file = pipePath();
    let server = await createServer(file, () => {});
    servers.push(server);
    // second server on the same path -> EADDRINUSE
    await assert.rejects(createServer(file, () => {}), err => {
      assert.strictEqual(err.code, 'EADDRINUSE');
      return true;
    });
    assert.ok(fs.existsSync(file));
  });
});
