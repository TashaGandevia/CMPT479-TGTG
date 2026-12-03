import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function uniquePipePath() {
  let name = `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), `${name}.sock`);
}

function connectClient(pipePath) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipePath);
    socket.once('connect', () => resolve(socket));
    socket.once('error', reject);
  });
}

function frame(obj) {
  let body = JSON.stringify(obj);
  return `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
}

function readMessage(socket) {
  return new Promise((resolve, reject) => {
    let buf = Buffer.alloc(0);
    function onData(chunk) {
      buf = Buffer.concat([buf, chunk]);
      let str = buf.toString('utf8');
      let idx = str.indexOf('\r\n\r\n');
      if (idx === -1) return;
      let header = str.slice(0, idx);
      let match = /Content-Length: (\d+)/i.exec(header);
      if (!match) {
        socket.removeListener('data', onData);
        reject(new Error('No content length'));
        return;
      }
      let len = Number(match[1]);
      let bodyBuf = buf.slice(Buffer.byteLength(str.slice(0, idx + 4)));
      if (bodyBuf.length >= len) {
        socket.removeListener('data', onData);
        resolve(JSON.parse(bodyBuf.slice(0, len).toString('utf8')));
      }
    }
    socket.on('data', onData);
    socket.once('error', reject);
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  this.timeout(10000);

  let servers;
  let sockets;

  beforeEach(() => {
    servers = [];
    sockets = [];
  });

  afterEach(async () => {
    for (let s of sockets) {
      s.destroy();
    }
    for (let srv of servers) {
      try {
        await srv.close();
      } catch (e) {
        // already closed
      }
    }
  });

  it('resolves with an object that has a close function', async () => {
    let server = await createServer(uniquePipePath(), () => {});
    servers.push(server);
    assert.strictEqual(typeof server, 'object');
    assert.strictEqual(typeof server.close, 'function');
  });

  it('close returns a promise that resolves', async () => {
    let server = await createServer(uniquePipePath(), () => {});
    let result = server.close();
    assert.ok(result instanceof Promise);
    assert.strictEqual(await result, undefined);
  });

  it('rejects when the pipe cannot be listened on', async function () {
    if (process.platform === 'win32') {
      this.skip();
    }
    let bad = path.join(
      os.tmpdir(),
      `parcel-nonexistent-dir-${process.pid}-${Date.now()}`,
      'x.sock',
    );
    await assert.rejects(
      () => createServer(bad, () => {}),
      err => {
        assert.ok(err instanceof Error);
        assert.ok(err.code);
        return true;
      },
    );
  });

  it('rejects when the pipe is already in use', async () => {
    let p = uniquePipePath();
    let first = await createServer(p, () => {});
    servers.push(first);
    await assert.rejects(
      () => createServer(p, () => {}),
      err => {
        assert.strictEqual(err.code, 'EADDRINUSE');
        return true;
      },
    );
  });

  it('calls setup with a connection when a client connects', async () => {
    let p = uniquePipePath();
    let connectionPromise = null;
    let resolveConn;
    connectionPromise = new Promise(res => {
      resolveConn = res;
    });
    let server = await createServer(p, connection => resolveConn(connection));
    servers.push(server);

    let client = await connectClient(p);
    sockets.push(client);

    let connection = await connectionPromise;
    assert.ok(connection);
    assert.strictEqual(typeof connection.onRequest, 'function');
    assert.strictEqual(typeof connection.sendRequest, 'function');
  });

  it('does not call setup before any client connects', async () => {
    let calls = 0;
    let server = await createServer(uniquePipePath(), () => {
      calls++;
    });
    servers.push(server);
    await new Promise(res => setTimeout(res, 50));
    assert.strictEqual(calls, 0);
  });

  it('calls setup once per connected client', async () => {
    let p = uniquePipePath();
    let calls = 0;
    let server = await createServer(p, () => {
      calls++;
    });
    servers.push(server);

    sockets.push(await connectClient(p));
    sockets.push(await connectClient(p));
    await new Promise(res => setTimeout(res, 50));
    assert.strictEqual(calls, 2);
  });

  it('lets the connection answer JSON-RPC requests over the socket', async () => {
    let p = uniquePipePath();
    let server = await createServer(p, connection => {
      connection.onRequest('ping', () => 'pong');
    });
    servers.push(server);

    let client = await connectClient(p);
    sockets.push(client);

    let responsePromise = readMessage(client);
    client.write(frame({jsonrpc: '2.0', id: 1, method: 'ping', params: []}));
    let response = await responsePromise;
    assert.strictEqual(response.id, 1);
    assert.strictEqual(response.result, 'pong');
  });

  it('stops accepting new connections after close', async () => {
    let p = uniquePipePath();
    let server = await createServer(p, () => {});
    await server.close();
    await assert.rejects(() => connectClient(p));
  });

  it('close rejects if the server was already closed', async () => {
    let server = await createServer(uniquePipePath(), () => {});
    await server.close();
    await assert.rejects(
      () => server.close(),
      err => {
        assert.ok(err instanceof Error);
        return true;
      },
    );
  });
});
