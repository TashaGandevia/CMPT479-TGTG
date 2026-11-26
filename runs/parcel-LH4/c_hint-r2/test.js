import assert from 'assert';
import * as os from 'os';
import * as path from 'path';
import * as net from 'net';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function pipePath() {
  counter++;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\parcel-lh4-test-${process.pid}-${counter}`;
  }
  return path.join(
    os.tmpdir(),
    `parcel-lh4-${process.pid}-${Date.now()}-${counter}.sock`,
  );
}

function connectClient(p) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(p);
    socket.once('connect', () => resolve(socket));
    socket.once('error', reject);
  });
}

function deferred() {
  let resolve;
  let promise = new Promise(r => {
    resolve = r;
  });
  return {promise, resolve};
}

function timeout(promise, ms = 2000) {
  return Promise.race([
    promise,
    new Promise((_, rej) =>
      setTimeout(() => rej(new Error('Timed out waiting')), ms),
    ),
  ]);
}

describe('createClientPipeTransport (via createServer)', function () {
  let servers = [];
  let clients = [];

  afterEach(async function () {
    for (let c of clients) {
      c.destroy();
    }
    clients = [];
    for (let s of servers) {
      try {
        await s.close();
      } catch (e) {
        // already closed
      }
    }
    servers = [];
  });

  it('resolves with an object exposing a close function', async function () {
    let server = await createServer(pipePath(), () => {});
    servers.push(server);
    assert.strictEqual(typeof server, 'object');
    assert.strictEqual(typeof server.close, 'function');
  });

  it('listens on the given pipe so clients can connect', async function () {
    let p = pipePath();
    servers.push(await createServer(p, () => {}));
    let client = await connectClient(p);
    clients.push(client);
    assert.ok(client);
  });

  it('calls setup with a message connection when a client connects', async function () {
    let p = pipePath();
    let d = deferred();
    servers.push(await createServer(p, connection => d.resolve(connection)));
    clients.push(await connectClient(p));
    let connection = await timeout(d.promise);
    assert.strictEqual(typeof connection.sendRequest, 'function');
    assert.strictEqual(typeof connection.sendNotification, 'function');
    assert.strictEqual(typeof connection.onNotification, 'function');
    assert.strictEqual(typeof connection.listen, 'function');
  });

  it('does not call setup before any client connects', async function () {
    let calls = 0;
    servers.push(await createServer(pipePath(), () => calls++));
    await new Promise(r => setTimeout(r, 20));
    assert.strictEqual(calls, 0);
  });

  it('calls setup once per connected client', async function () {
    let p = pipePath();
    let connections = [];
    let d = deferred();
    servers.push(
      await createServer(p, c => {
        connections.push(c);
        if (connections.length === 2) d.resolve();
      }),
    );
    clients.push(await connectClient(p));
    clients.push(await connectClient(p));
    await timeout(d.promise);
    assert.strictEqual(connections.length, 2);
    assert.notStrictEqual(connections[0], connections[1]);
  });

  it('wires the socket to a listening JSON-RPC connection', async function () {
    let p = pipePath();
    let received = deferred();
    servers.push(
      await createServer(p, connection => {
        connection.onNotification('ping', params => received.resolve(params));
      }),
    );
    let client = await connectClient(p);
    clients.push(client);

    let body = JSON.stringify({
      jsonrpc: '2.0',
      method: 'ping',
      params: {a: 1},
    });
    client.write(
      `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`,
    );

    let params = await timeout(received.promise);
    assert.deepStrictEqual(params, {a: 1});
  });

  it('rejects when the server cannot listen on the pipe', async function () {
    if (process.platform === 'win32') {
      this.skip();
    }
    let bad = path.join(os.tmpdir(), `does-not-exist-${Date.now()}`, 'x.sock');
    await assert.rejects(
      () => createServer(bad, () => {}),
      err => {
        assert.ok(err instanceof Error);
        assert.ok(err.code);
        return true;
      },
    );
  });

  it('rejects when the pipe is already in use', async function () {
    let p = pipePath();
    servers.push(await createServer(p, () => {}));
    await assert.rejects(
      () => createServer(p, () => {}),
      err => {
        assert.strictEqual(err.code, 'EADDRINUSE');
        return true;
      },
    );
  });

  it('close() resolves and stops accepting connections', async function () {
    let p = pipePath();
    let server = await createServer(p, () => {});
    await server.close();
    await assert.rejects(() => connectClient(p));
  });

  it('close() rejects if the server is already closed', async function () {
    let server = await createServer(pipePath(), () => {});
    await server.close();
    await assert.rejects(
      () => server.close(),
      err => {
        assert.ok(err instanceof Error);
        assert.strictEqual(err.code, 'ERR_SERVER_NOT_RUNNING');
        return true;
      },
    );
  });

  it('close() returns a promise', async function () {
    let server = await createServer(pipePath(), () => {});
    let result = server.close();
    assert.ok(result instanceof Promise);
    await result;
  });
});
