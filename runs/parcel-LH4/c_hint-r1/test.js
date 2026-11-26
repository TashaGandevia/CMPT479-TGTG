import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

function makePipePath(dir, name) {
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\parcel-lsp-test-${process.pid}-${Date.now()}-${name}`;
  }
  return path.join(dir, name);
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
      let headerEnd = str.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;
      let match = /Content-Length: (\d+)/i.exec(str.slice(0, headerEnd));
      if (!match) return reject(new Error('No content length'));
      let len = Number(match[1]);
      let bodyBuf = buf.slice(Buffer.byteLength(str.slice(0, headerEnd + 4)));
      if (bodyBuf.length >= len) {
        socket.removeListener('data', onData);
        resolve(JSON.parse(bodyBuf.slice(0, len).toString('utf8')));
      }
    }
    socket.on('data', onData);
    socket.on('error', reject);
  });
}

function connect(pipePath) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipePath);
    socket.once('connect', () => resolve(socket));
    socket.once('error', reject);
  });
}

describe('createClientPipeTransport (via createServer)', function () {
  let dir;
  let servers;
  let sockets;
  let counter = 0;

  beforeEach(function () {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-lsp-ipc-'));
    servers = [];
    sockets = [];
  });

  afterEach(async function () {
    for (let s of sockets) s.destroy();
    for (let srv of servers) {
      try {
        await srv.close();
      } catch (e) {
        // already closed
      }
    }
    try {
      fs.rmSync(dir, {recursive: true, force: true});
    } catch (e) {
      // ignore
    }
  });

  function pipe() {
    return makePipePath(dir, `p${counter++}.sock`);
  }

  async function start(p, setup) {
    let srv = await createServer(p, setup);
    servers.push(srv);
    return srv;
  }

  async function client(p) {
    let s = await connect(p);
    sockets.push(s);
    return s;
  }

  it('resolves with an object exposing a close function', async function () {
    let srv = await start(pipe(), () => {});
    assert.strictEqual(typeof srv.close, 'function');
  });

  it('accepts connections on the given pipe', async function () {
    let p = pipe();
    await start(p, () => {});
    let s = await client(p);
    assert.ok(s);
  });

  it('calls setup with a message connection when a client connects', async function () {
    let p = pipe();
    let received = new Promise(resolve => {
      start(p, connection => resolve(connection));
    });
    // wait until server is listening
    let connection;
    for (let i = 0; i < 100; i++) {
      try {
        await client(p);
        break;
      } catch (e) {
        await new Promise(r => setTimeout(r, 10));
      }
    }
    connection = await received;
    assert.strictEqual(typeof connection.sendRequest, 'function');
    assert.strictEqual(typeof connection.onRequest, 'function');
    assert.strictEqual(typeof connection.sendNotification, 'function');
  });

  it('does not call setup before a client connects', async function () {
    let calls = 0;
    await start(pipe(), () => {
      calls++;
    });
    await new Promise(r => setTimeout(r, 20));
    assert.strictEqual(calls, 0);
  });

  it('calls setup once per client connection', async function () {
    let p = pipe();
    let calls = 0;
    await start(p, () => {
      calls++;
    });
    await client(p);
    await client(p);
    await new Promise(r => setTimeout(r, 50));
    assert.strictEqual(calls, 2);
  });

  it('listens on the connection so requests are answered', async function () {
    let p = pipe();
    await start(p, connection => {
      connection.onRequest('echo', params => ({echoed: params}));
    });
    let s = await client(p);
    let response = readMessage(s);
    s.write(
      frame({jsonrpc: '2.0', id: 1, method: 'echo', params: {a: 1}}),
    );
    let msg = await response;
    assert.strictEqual(msg.id, 1);
    assert.deepStrictEqual(msg.result, {echoed: {a: 1}});
  });

  it('can send notifications from the server to the client', async function () {
    let p = pipe();
    await start(p, connection => {
      connection.sendNotification('hello', {x: 2});
    });
    let s = await client(p);
    let msg = await readMessage(s);
    assert.strictEqual(msg.method, 'hello');
    assert.deepStrictEqual(msg.params, {x: 2});
  });

  it('rejects when the pipe cannot be listened on', async function () {
    let p = makePipePath(path.join(dir, 'does-not-exist'), 'x.sock');
    if (process.platform === 'win32') {
      p = '\\\\.\\pipe\\';
    }
    await assert.rejects(
      createServer(p, () => {}),
      err => err instanceof Error,
    );
  });

  it('close() resolves and stops accepting connections', async function () {
    let p = pipe();
    let srv = await createServer(p, () => {});
    await srv.close();
    await assert.rejects(connect(p));
  });

  it('close() rejects if the server is already closed', async function () {
    let srv = await createServer(pipe(), () => {});
    await srv.close();
    await assert.rejects(srv.close(), err => err instanceof Error);
  });
});
