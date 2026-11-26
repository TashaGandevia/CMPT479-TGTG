import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import sinon from 'sinon';

import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function pipePath() {
  counter++;
  let name = `lsp-t-${process.pid}-${counter}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), `${name}.sock`);
}

function connectClient(p) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(p);
    socket.once('connect', () => {
      socket.removeListener('error', reject);
      resolve(socket);
    });
    socket.once('error', reject);
  });
}

function frame(msg) {
  let body = JSON.stringify(msg);
  return `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
}

// Sends a JSON-RPC request over a raw socket and resolves with the response.
function sendRequest(socket, id, method, params) {
  return new Promise((resolve, reject) => {
    let buf = Buffer.alloc(0);
    function onData(d) {
      buf = Buffer.concat([buf, d]);
      let headerEnd = buf.indexOf('\r\n\r\n');
      if (headerEnd < 0) return;
      let m = /Content-Length: (\d+)/i.exec(buf.slice(0, headerEnd).toString());
      let len = Number(m[1]);
      let start = headerEnd + 4;
      if (buf.length < start + len) return;
      socket.removeListener('data', onData);
      resolve(JSON.parse(buf.slice(start, start + len).toString('utf8')));
    }
    socket.on('data', onData);
    socket.once('error', reject);
    socket.write(frame({jsonrpc: '2.0', id, method, params}));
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

  it('resolves with an object exposing a close function', async () => {
    let server = await createServer(pipePath(), () => {});
    servers.push(server);
    assert.strictEqual(typeof server.close, 'function');
  });

  it('accepts client connections on the given pipe', async () => {
    let p = pipePath();
    servers.push(await createServer(p, () => {}));
    let socket = await connectClient(p);
    sockets.push(socket);
    assert.ok(socket);
  });

  it('calls setup with a message connection for each client connection', async () => {
    let p = pipePath();
    let setup = sinon.spy(conn => {
      conn.onRequest('ping', params => ({pong: params}));
    });
    servers.push(await createServer(p, setup));

    let s1 = await connectClient(p);
    sockets.push(s1);
    let r1 = await sendRequest(s1, 1, 'ping', 'a');
    assert.strictEqual(setup.callCount, 1);

    let s2 = await connectClient(p);
    sockets.push(s2);
    let r2 = await sendRequest(s2, 1, 'ping', 'b');
    assert.strictEqual(setup.callCount, 2);

    assert.strictEqual(r1.result.pong, 'a');
    assert.strictEqual(r2.result.pong, 'b');

    let conn = setup.firstCall.args[0];
    assert.strictEqual(typeof conn.sendRequest, 'function');
    assert.strictEqual(typeof conn.onRequest, 'function');
  });

  it('listens on the connection so requests get responses', async () => {
    let p = pipePath();
    servers.push(
      await createServer(p, conn => {
        conn.onRequest('add', ([a, b]) => a + b);
      }),
    );
    let socket = await connectClient(p);
    sockets.push(socket);
    let res = await sendRequest(socket, 7, 'add', [2, 3]);
    assert.strictEqual(res.id, 7);
    assert.strictEqual(res.result, 5);
  });

  it('responds with an error for unknown methods', async () => {
    let p = pipePath();
    servers.push(await createServer(p, () => {}));
    let socket = await connectClient(p);
    sockets.push(socket);
    let res = await sendRequest(socket, 1, 'nope', null);
    assert.ok(res.error);
    assert.strictEqual(res.error.code, -32601);
  });

  it('rejects when the pipe cannot be listened on', async () => {
    let bad =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent-dir\\x\\y'
        : path.join(os.tmpdir(), `no-such-dir-${process.pid}`, 'x.sock');
    await assert.rejects(createServer(bad, () => {}));
  });

  it('rejects when the pipe is already in use', async () => {
    let p = pipePath();
    servers.push(await createServer(p, () => {}));
    await assert.rejects(
      createServer(p, () => {}),
      e => e.code === 'EADDRINUSE',
    );
  });

  it('close() resolves and stops accepting connections', async () => {
    let p = pipePath();
    let server = await createServer(p, () => {});
    await server.close();
    await assert.rejects(connectClient(p));
  });

  it('close() resolves after clients disconnect', async () => {
    let p = pipePath();
    let server = await createServer(p, () => {});
    let socket = await connectClient(p);
    socket.destroy();
    await server.close();
  });

  it('close() rejects when the server is already closed', async () => {
    let server = await createServer(pipePath(), () => {});
    await server.close();
    await assert.rejects(server.close());
  });
});
