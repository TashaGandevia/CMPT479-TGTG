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
  let name = `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), `${name}.sock`);
}

function connectClient(pipeName) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipeName);
    socket.once('connect', () => resolve(socket));
    socket.once('error', reject);
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  let servers = [];
  let sockets = [];
  let pipes = [];

  function newPipe() {
    let p = uniquePipeName();
    pipes.push(p);
    return p;
  }

  afterEach(async function () {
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

  it('resolves with an object that has a close function', async function () {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    servers.push(server);
    assert.strictEqual(typeof server, 'object');
    assert.strictEqual(typeof server.close, 'function');
  });

  it('listens on the given pipe so clients can connect', async function () {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    servers.push(server);
    let socket = await connectClient(pipe);
    sockets.push(socket);
    assert.ok(socket);
  });

  it('calls setup with a connection when a client connects', async function () {
    let pipe = newPipe();
    let setupPromise = new Promise(resolve => {
      createServer(pipe, connection => resolve(connection)).then(s =>
        servers.push(s),
      );
    });
    // wait until the server is listening
    let socket;
    for (let i = 0; i < 100 && !socket; i++) {
      try {
        socket = await connectClient(pipe);
      } catch (e) {
        await new Promise(r => setTimeout(r, 10));
      }
    }
    assert.ok(socket, 'client should connect');
    sockets.push(socket);
    let connection = await setupPromise;
    assert.ok(connection);
    assert.strictEqual(typeof connection.sendRequest, 'function');
    assert.strictEqual(typeof connection.onRequest, 'function');
  });

  it('allows JSON-RPC communication over the pipe', async function () {
    let pipe = newPipe();
    let server = await createServer(pipe, connection => {
      connection.onRequest('ping', params => ({pong: params.value}));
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
    assert.deepStrictEqual(result, {pong: 42});
    client.dispose();
  });

  it('calls setup once per connected client', async function () {
    let pipe = newPipe();
    let count = 0;
    let server = await createServer(pipe, () => {
      count++;
    });
    servers.push(server);

    sockets.push(await connectClient(pipe));
    sockets.push(await connectClient(pipe));
    await new Promise(r => setTimeout(r, 50));
    assert.strictEqual(count, 2);
  });

  it('rejects when the server cannot listen', async function () {
    let pipe =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent\\dir\\x'
        : path.join(os.tmpdir(), 'definitely-missing-dir-xyz', 'a.sock');
    await assert.rejects(createServer(pipe, () => {}));
  });

  it('rejects when the pipe is already in use', async function () {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    servers.push(server);
    await assert.rejects(
      createServer(pipe, () => {}),
      err => err && err.code === 'EADDRINUSE',
    );
  });

  it('close() resolves and stops accepting connections', async function () {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    await server.close();
    await assert.rejects(connectClient(pipe));
  });

  it('close() rejects if the server is already closed', async function () {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    await server.close();
    await assert.rejects(server.close());
  });
});
