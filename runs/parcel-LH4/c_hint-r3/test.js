import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function uniquePipe() {
  return path.join(
    os.tmpdir(),
    `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}.sock`,
  );
}

function frame(obj) {
  let body = JSON.stringify(obj);
  return `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
}

function readFrame(socket) {
  return new Promise((resolve, reject) => {
    let buf = '';
    socket.on('error', reject);
    socket.on('data', chunk => {
      buf += chunk.toString('utf8');
      let idx = buf.indexOf('\r\n\r\n');
      if (idx === -1) return;
      let m = /Content-Length: (\d+)/i.exec(buf.slice(0, idx));
      let len = Number(m[1]);
      let body = buf.slice(idx + 4);
      if (Buffer.byteLength(body) >= len) {
        resolve(JSON.parse(body));
      }
    });
  });
}

function connect(pipe) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipe);
    socket.once('connect', () => resolve(socket));
    socket.once('error', reject);
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  let servers = [];
  let sockets = [];
  let pipes = [];

  function newPipe() {
    let p = uniquePipe();
    pipes.push(p);
    return p;
  }

  afterEach(async function () {
    for (let s of sockets) s.destroy();
    sockets = [];
    for (let s of servers) {
      try {
        await s.close();
      } catch (e) {
        // already closed
      }
    }
    servers = [];
    for (let p of pipes) {
      try {
        fs.unlinkSync(p);
      } catch (e) {
        // ignore
      }
    }
    pipes = [];
  });

  it('resolves with an object exposing a close function', async function () {
    let server = await createServer(newPipe(), () => {});
    servers.push(server);
    assert.strictEqual(typeof server.close, 'function');
  });

  it('listens on the given pipe so that clients can connect', async function () {
    let pipe = newPipe();
    servers.push(await createServer(pipe, () => {}));
    let socket = await connect(pipe);
    sockets.push(socket);
    assert.ok(socket);
  });

  it('calls setup with a message connection when a client connects', async function () {
    let pipe = newPipe();
    let received;
    let called = new Promise(resolve => {
      servers.push(null);
      received = resolve;
    });
    servers.pop();
    servers.push(
      await createServer(pipe, connection => {
        received(connection);
      }),
    );
    sockets.push(await connect(pipe));
    let connection = await called;
    assert.ok(connection);
    assert.strictEqual(typeof connection.onRequest, 'function');
    assert.strictEqual(typeof connection.sendNotification, 'function');
  });

  it('serves JSON-RPC requests over the connection', async function () {
    let pipe = newPipe();
    servers.push(
      await createServer(pipe, connection => {
        connection.onRequest('ping', params => ({value: params.value + 1}));
      }),
    );
    let socket = await connect(pipe);
    sockets.push(socket);
    let response = readFrame(socket);
    socket.write(
      frame({jsonrpc: '2.0', id: 1, method: 'ping', params: {value: 41}}),
    );
    let res = await response;
    assert.strictEqual(res.id, 1);
    assert.deepStrictEqual(res.result, {value: 42});
  });

  it('calls setup once per client connection', async function () {
    let pipe = newPipe();
    let count = 0;
    servers.push(
      await createServer(pipe, () => {
        count++;
      }),
    );
    sockets.push(await connect(pipe));
    sockets.push(await connect(pipe));
    await new Promise(r => setTimeout(r, 50));
    assert.strictEqual(count, 2);
  });

  it('rejects when the pipe cannot be listened on', async function () {
    let pipe = path.join(
      os.tmpdir(),
      `parcel-nonexistent-dir-${Date.now()}`,
      'nested',
      'x.sock',
    );
    await assert.rejects(
      () => createServer(pipe, () => {}),
      err => {
        assert.ok(err instanceof Error);
        assert.ok(err.code);
        return true;
      },
    );
  });

  it('rejects when the pipe is already in use', async function () {
    let pipe = newPipe();
    servers.push(await createServer(pipe, () => {}));
    await assert.rejects(
      () => createServer(pipe, () => {}),
      err => err.code === 'EADDRINUSE',
    );
  });

  it('close() resolves and stops accepting connections', async function () {
    let pipe = newPipe();
    let server = await createServer(pipe, () => {});
    await server.close();
    await assert.rejects(() => connect(pipe));
  });

  it('close() rejects if the server is already closed', async function () {
    let server = await createServer(newPipe(), () => {});
    await server.close();
    await assert.rejects(() => server.close());
  });
});
