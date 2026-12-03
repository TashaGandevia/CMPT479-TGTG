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
function uniquePipe() {
  let name = `parcel-lh4-${process.pid}-${Date.now()}-${counter++}.sock`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), name);
}

function connectClient(pipe) {
  return new Promise((resolve, reject) => {
    let socket = net.createConnection(pipe);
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

function closeClient(client) {
  try {
    client.connection.dispose();
  } catch (e) {
    // ignore
  }
  client.socket.destroy();
}

describe('createClientPipeTransport (via createServer)', function () {
  this.timeout(10000);

  let pipes = [];
  let servers = [];
  let clients = [];

  function newPipe() {
    let p = uniquePipe();
    pipes.push(p);
    return p;
  }

  afterEach(async () => {
    for (let c of clients) closeClient(c);
    clients = [];
    for (let s of servers) {
      try {
        await s.close();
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

  it('resolves with an object that has a close function', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    servers.push(server);
    assert.strictEqual(typeof server, 'object');
    assert.strictEqual(typeof server.close, 'function');
  });

  it('rejects when the pipe cannot be listened on', async () => {
    let bad = path.join(
      os.tmpdir(),
      'parcel-lh4-nonexistent-dir-' + Date.now(),
      'sub',
      'x.sock',
    );
    if (process.platform === 'win32') {
      bad = '\\\\.\\pipe\\nonexistent\\\\invalid\\name\\x';
    }
    let error;
    try {
      let s = await createServer(bad, () => {});
      servers.push(s);
    } catch (e) {
      error = e;
    }
    assert(error instanceof Error, 'expected rejection with an Error');
  });

  it('rejects when the pipe is already in use by another server', async () => {
    if (process.platform === 'win32') return;
    let pipe = newPipe();
    let first = await createServer(pipe, () => {});
    servers.push(first);
    let error;
    try {
      let second = await createServer(pipe, () => {});
      servers.push(second);
    } catch (e) {
      error = e;
    }
    assert(error instanceof Error);
    assert.strictEqual(error.code, 'EADDRINUSE');
  });

  it('calls setup with a connection when a client connects', async () => {
    let pipe = newPipe();
    let setupCalled = new Promise(resolve => {
      createServer(pipe, connection => resolve(connection)).then(s =>
        servers.push(s),
      );
    });
    // wait until server is listening
    let client;
    for (let i = 0; i < 100; i++) {
      try {
        client = await connectClient(pipe);
        break;
      } catch (e) {
        await new Promise(r => setTimeout(r, 20));
      }
    }
    assert(client, 'client should connect');
    clients.push(client);
    let connection = await setupCalled;
    assert.strictEqual(typeof connection.sendRequest, 'function');
    assert.strictEqual(typeof connection.onRequest, 'function');
  });

  it('serves requests on the connection passed to setup', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, connection => {
      connection.onRequest('ping', arg => ({pong: arg}));
    });
    servers.push(server);

    let client = await connectClient(pipe);
    clients.push(client);
    let result = await client.connection.sendRequest('ping', 'hello');
    assert.deepStrictEqual(result, {pong: 'hello'});
  });

  it('invokes setup once per client connection', async () => {
    let pipe = newPipe();
    let count = 0;
    let server = await createServer(pipe, connection => {
      count++;
      connection.onRequest('id', () => count);
    });
    servers.push(server);

    let c1 = await connectClient(pipe);
    clients.push(c1);
    let c2 = await connectClient(pipe);
    clients.push(c2);

    let r1 = await c1.connection.sendRequest('id');
    let r2 = await c2.connection.sendRequest('id');
    assert.strictEqual(count, 2);
    assert(r1 >= 1 && r2 >= 1);
  });

  it('close() resolves and stops accepting connections', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    let result = await server.close();
    assert.strictEqual(result, undefined);

    let error;
    try {
      let c = await connectClient(pipe);
      clients.push(c);
    } catch (e) {
      error = e;
    }
    assert(error instanceof Error, 'connecting after close should fail');
  });

  it('close() rejects when called on a server that is already closed', async () => {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    await server.close();
    let error;
    try {
      await server.close();
    } catch (e) {
      error = e;
    }
    assert(error instanceof Error);
    assert.strictEqual(error.code, 'ERR_SERVER_NOT_RUNNING');
  });
});
