import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function pipePath() {
  let name = `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), name + '.sock');
}

function connectClient(pipe) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipe);
    socket.once('error', reject);
    socket.once('connect', () => {
      socket.removeListener('error', reject);
      resolve(socket);
    });
  });
}

function frame(obj) {
  let body = JSON.stringify(obj);
  return `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
}

function readMessage(socket) {
  return new Promise((resolve, reject) => {
    let buf = Buffer.alloc(0);
    let onData = chunk => {
      buf = Buffer.concat([buf, chunk]);
      let str = buf.toString('utf8');
      let idx = str.indexOf('\r\n\r\n');
      if (idx === -1) return;
      let header = str.slice(0, idx);
      let match = /Content-Length: (\d+)/i.exec(header);
      if (!match) return reject(new Error('no content length'));
      let len = parseInt(match[1], 10);
      let rest = buf.slice(Buffer.byteLength(str.slice(0, idx + 4)));
      if (rest.length >= len) {
        socket.removeListener('data', onData);
        resolve(JSON.parse(rest.slice(0, len).toString('utf8')));
      }
    };
    socket.on('data', onData);
    socket.once('error', reject);
  });
}

describe('createClientPipeTransport (via createServer)', () => {
  let servers = [];
  let sockets = [];
  let pipes = [];

  function newPipe() {
    let p = pipePath();
    pipes.push(p);
    return p;
  }

  afterEach(async () => {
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
    let srv = await createServer(pipe, () => {});
    servers.push(srv);
    assert.strictEqual(typeof srv, 'object');
    assert.strictEqual(typeof srv.close, 'function');
  });

  it('listens on the given pipe so clients can connect', async () => {
    let pipe = newPipe();
    servers.push(await createServer(pipe, () => {}));
    let socket = await connectClient(pipe);
    sockets.push(socket);
    assert.ok(socket);
  });

  it('calls setup with a connection when a client connects', async () => {
    let pipe = newPipe();
    let received = new Promise(resolve => {
      createServer(pipe, connection => resolve(connection)).then(s =>
        servers.push(s),
      );
    });
    // wait until the server is listening
    let socket;
    for (let i = 0; i < 50; i++) {
      try {
        socket = await connectClient(pipe);
        break;
      } catch (e) {
        await new Promise(r => setTimeout(r, 20));
      }
    }
    assert.ok(socket, 'client could connect');
    sockets.push(socket);
    let connection = await received;
    assert.strictEqual(typeof connection.sendRequest, 'function');
    assert.strictEqual(typeof connection.onRequest, 'function');
  });

  it('serves JSON-RPC requests through the created connection', async () => {
    let pipe = newPipe();
    servers.push(
      await createServer(pipe, connection => {
        connection.onRequest('echo', params => ({echoed: params}));
      }),
    );
    let socket = await connectClient(pipe);
    sockets.push(socket);
    let response = readMessage(socket);
    socket.write(
      frame({jsonrpc: '2.0', id: 1, method: 'echo', params: {a: 1}}),
    );
    let msg = await response;
    assert.strictEqual(msg.id, 1);
    assert.deepStrictEqual(msg.result, {echoed: {a: 1}});
  });

  it('calls setup once per connected client', async () => {
    let pipe = newPipe();
    let count = 0;
    servers.push(
      await createServer(pipe, () => {
        count++;
      }),
    );
    sockets.push(await connectClient(pipe));
    sockets.push(await connectClient(pipe));
    for (let i = 0; i < 50 && count < 2; i++) {
      await new Promise(r => setTimeout(r, 20));
    }
    assert.strictEqual(count, 2);
  });

  it('rejects if the server fails to listen', async () => {
    let pipe =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent-dir\\x\\y'
        : path.join(os.tmpdir(), 'parcel-lsp-does-not-exist-' + Date.now(), 'x.sock');
    await assert.rejects(createServer(pipe, () => {}));
  });

  it('rejects if the pipe is already in use', async () => {
    let pipe = newPipe();
    servers.push(await createServer(pipe, () => {}));
    await assert.rejects(
      createServer(pipe, () => {}),
      e => e && e.code === 'EADDRINUSE',
    );
  });

  it('close() resolves and stops accepting connections', async () => {
    let pipe = newPipe();
    let srv = await createServer(pipe, () => {});
    await srv.close();
    await assert.rejects(connectClient(pipe));
  });

  it('close() rejects if the server is already closed', async () => {
    let pipe = newPipe();
    let srv = await createServer(pipe, () => {});
    await srv.close();
    await assert.rejects(srv.close());
  });
});
