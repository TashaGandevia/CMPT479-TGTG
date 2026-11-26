import assert from 'assert';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import {createServer} from '../packages/reporters/lsp-reporter/src/ipc.js';

let counter = 0;
function makePipeName() {
  let name = `parcel-lsp-test-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), `${name}.sock`);
}

function connect(pipeName) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipeName);
    socket.once('error', reject);
    socket.once('connect', () => {
      socket.removeListener('error', reject);
      resolve(socket);
    });
  });
}

function waitFor(predicate, timeout = 2000) {
  return new Promise((resolve, reject) => {
    let start = Date.now();
    (function check() {
      if (predicate()) return resolve();
      if (Date.now() - start > timeout) {
        return reject(new Error('Timed out waiting for condition'));
      }
      setTimeout(check, 5);
    })();
  });
}

function sendMessage(socket, message) {
  let body = Buffer.from(JSON.stringify(message), 'utf8');
  socket.write(`Content-Length: ${body.length}\r\n\r\n`);
  socket.write(body);
}

function readMessage(socket) {
  return new Promise((resolve, reject) => {
    let buffer = Buffer.alloc(0);
    let onData = chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      let headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;
      let header = buffer.slice(0, headerEnd).toString('utf8');
      let match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) {
        cleanup();
        return reject(new Error('No Content-Length header'));
      }
      let length = parseInt(match[1], 10);
      let bodyStart = headerEnd + 4;
      if (buffer.length < bodyStart + length) return;
      cleanup();
      resolve(
        JSON.parse(buffer.slice(bodyStart, bodyStart + length).toString()),
      );
    };
    let onError = err => {
      cleanup();
      reject(err);
    };
    let cleanup = () => {
      socket.removeListener('data', onData);
      socket.removeListener('error', onError);
    };
    socket.on('data', onData);
    socket.on('error', onError);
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

  async function start(pipeName, setup) {
    let srv = await createServer(pipeName, setup);
    servers.push(srv);
    return srv;
  }

  async function connectClient(pipeName) {
    let s = await connect(pipeName);
    sockets.push(s);
    return s;
  }

  it('resolves with an object that has a close function', async () => {
    let srv = await start(makePipeName(), () => {});
    assert.strictEqual(typeof srv, 'object');
    assert.strictEqual(typeof srv.close, 'function');
  });

  it('listens on the given pipe so clients can connect', async () => {
    let pipeName = makePipeName();
    await start(pipeName, () => {});
    let socket = await connectClient(pipeName);
    assert.ok(socket);
  });

  it('calls setup with a message connection when a client connects', async () => {
    let pipeName = makePipeName();
    let connections = [];
    await start(pipeName, c => connections.push(c));
    assert.strictEqual(connections.length, 0);

    await connectClient(pipeName);
    await waitFor(() => connections.length === 1);

    let conn = connections[0];
    assert.strictEqual(typeof conn.sendRequest, 'function');
    assert.strictEqual(typeof conn.onRequest, 'function');
    assert.strictEqual(typeof conn.sendNotification, 'function');
  });

  it('calls setup once per connected client', async () => {
    let pipeName = makePipeName();
    let count = 0;
    await start(pipeName, () => count++);

    await connectClient(pipeName);
    await connectClient(pipeName);
    await connectClient(pipeName);
    await waitFor(() => count === 3);
    assert.strictEqual(count, 3);
  });

  it('wires the connection so JSON-RPC requests get responses', async () => {
    let pipeName = makePipeName();
    await start(pipeName, connection => {
      connection.onRequest('echo', params => ({got: params}));
    });

    let socket = await connectClient(pipeName);
    let response = readMessage(socket);
    sendMessage(socket, {
      jsonrpc: '2.0',
      id: 1,
      method: 'echo',
      params: {a: 1},
    });

    let result = await response;
    assert.strictEqual(result.id, 1);
    assert.deepStrictEqual(result.result, {got: {a: 1}});
  });

  it('delivers notifications from the client to the setup connection', async () => {
    let pipeName = makePipeName();
    let received = [];
    await start(pipeName, connection => {
      connection.onNotification('hello', params => received.push(params));
    });

    let socket = await connectClient(pipeName);
    sendMessage(socket, {jsonrpc: '2.0', method: 'hello', params: {x: 42}});
    await waitFor(() => received.length === 1);
    assert.deepStrictEqual(received[0], {x: 42});
  });

  it('close() resolves and stops accepting connections', async () => {
    let pipeName = makePipeName();
    let srv = await start(pipeName, () => {});

    await srv.close();

    let failed = false;
    try {
      let s = await connect(pipeName);
      s.destroy();
    } catch (e) {
      failed = true;
    }
    assert.ok(failed, 'connecting after close should fail');
  });

  it('close() resolves with undefined', async () => {
    let srv = await start(makePipeName(), () => {});
    let result = await srv.close();
    assert.strictEqual(result, undefined);
  });

  it('close() rejects when the server is already closed', async () => {
    let srv = await start(makePipeName(), () => {});
    await srv.close();
    await assert.rejects(() => srv.close());
  });

  it('rejects when the server cannot listen on the pipe', async () => {
    let badPath =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent-dir\\x\\y\\z'
        : path.join(os.tmpdir(), `no-such-dir-${Date.now()}`, 'x', 'y.sock');
    await assert.rejects(() => createServer(badPath, () => {}));
  });

  it('rejects when the pipe is already in use', async () => {
    if (process.platform !== 'win32') {
      // On POSIX, listening on an existing live socket path gives EADDRINUSE
      let pipeName = makePipeName();
      await start(pipeName, () => {});
      await assert.rejects(
        () => createServer(pipeName, () => {}),
        err => err && err.code === 'EADDRINUSE',
      );
    } else {
      let pipeName = makePipeName();
      await start(pipeName, () => {});
      await assert.rejects(() => createServer(pipeName, () => {}));
    }
  });
});
