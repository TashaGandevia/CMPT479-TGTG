import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import sinon from 'sinon';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function pipePath() {
  let name = `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), `${name}.sock`);
}

function connect(p) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(p);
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
    socket.on('error', reject);
    socket.on('data', data => {
      buf = Buffer.concat([buf, data]);
      let str = buf.toString('utf8');
      let idx = str.indexOf('\r\n\r\n');
      if (idx === -1) return;
      let match = /Content-Length: (\d+)/i.exec(str.slice(0, idx));
      let len = parseInt(match[1], 10);
      let bodyBuf = buf.slice(idx + 4);
      if (bodyBuf.length >= len) {
        resolve(JSON.parse(bodyBuf.slice(0, len).toString('utf8')));
      }
    });
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  let servers = [];
  let sockets = [];
  let paths = [];

  function newPath() {
    let p = pipePath();
    paths.push(p);
    return p;
  }

  afterEach(async function () {
    for (let s of sockets) s.destroy();
    sockets = [];
    for (let srv of servers) {
      try {
        await srv.close();
      } catch (e) {
        // already closed
      }
    }
    servers = [];
    for (let p of paths) {
      try {
        if (process.platform !== 'win32') fs.unlinkSync(p);
      } catch (e) {
        // ignore
      }
    }
    paths = [];
    sinon.restore();
  });

  it('resolves with an object that has a close function', async function () {
    let p = newPath();
    let server = await createServer(p, () => {});
    servers.push(server);
    assert.strictEqual(typeof server, 'object');
    assert.strictEqual(typeof server.close, 'function');
  });

  it('listens on the given pipe so clients can connect', async function () {
    let p = newPath();
    servers.push(await createServer(p, () => {}));
    let socket = await connect(p);
    sockets.push(socket);
    assert.ok(socket.writable);
  });

  it('calls setup with a message connection when a client connects', async function () {
    let p = newPath();
    let setup = sinon.spy();
    let called = new Promise(resolve => {
      setup = sinon.spy(conn => resolve(conn));
    });
    servers.push(await createServer(p, setup));
    assert.strictEqual(setup.callCount, 0);

    sockets.push(await connect(p));
    let conn = await called;

    assert.strictEqual(setup.callCount, 1);
    assert.strictEqual(typeof conn.sendRequest, 'function');
    assert.strictEqual(typeof conn.onRequest, 'function');
    assert.strictEqual(typeof conn.sendNotification, 'function');
  });

  it('calls setup once for each connecting client', async function () {
    let p = newPath();
    let count = 0;
    let waiters = [];
    let setup = () => {
      count++;
      waiters.forEach(w => w());
    };
    servers.push(await createServer(p, setup));

    let waitFor = n =>
      new Promise(resolve => {
        if (count >= n) return resolve();
        waiters.push(() => {
          if (count >= n) resolve();
        });
      });

    sockets.push(await connect(p));
    sockets.push(await connect(p));
    await waitFor(2);
    assert.strictEqual(count, 2);
  });

  it('wires the socket to a working JSON-RPC connection', async function () {
    let p = newPath();
    servers.push(
      await createServer(p, conn => {
        conn.onRequest('echo', params => ({got: params}));
      }),
    );

    let socket = await connect(p);
    sockets.push(socket);
    let response = readMessage(socket);
    socket.write(
      frame({jsonrpc: '2.0', id: 1, method: 'echo', params: ['hi']}),
    );
    let msg = await response;
    assert.strictEqual(msg.id, 1);
    assert.deepStrictEqual(msg.result, {got: ['hi']});
  });

  it('rejects when the pipe cannot be listened on', async function () {
    let p =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent\\dir\\x'
        : path.join(os.tmpdir(), 'parcel-nonexistent-dir-xyz', 'a.sock');
    await assert.rejects(createServer(p, () => {}));
  });

  it('rejects when the pipe is already in use', async function () {
    let p = newPath();
    servers.push(await createServer(p, () => {}));
    await assert.rejects(createServer(p, () => {}), err => {
      assert.strictEqual(err.code, 'EADDRINUSE');
      return true;
    });
    // the first server is still usable
    let socket = await connect(p);
    sockets.push(socket);
    assert.ok(socket.writable);
  });

  it('close() resolves and stops accepting connections', async function () {
    let p = newPath();
    let server = await createServer(p, () => {});
    await server.close();
    await assert.rejects(connect(p));
  });

  it('close() rejects if the server was already closed', async function () {
    let p = newPath();
    let server = await createServer(p, () => {});
    await server.close();
    await assert.rejects(server.close());
  });
});
