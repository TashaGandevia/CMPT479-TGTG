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
  let name = `parcel-lh4-${process.pid}-${Date.now()}-${counter++}`;
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\${name}`;
  }
  return path.join(os.tmpdir(), name + '.sock');
}

function connectClient(pipeName) {
  return new Promise((resolve, reject) => {
    let socket = net.connect(pipeName);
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

describe('createClientPipeTransport (via createServer)', () => {
  let cleanups;

  beforeEach(() => {
    cleanups = [];
  });

  afterEach(async () => {
    for (let fn of cleanups.reverse()) {
      try {
        await fn();
      } catch (e) {
        // ignore cleanup errors
      }
    }
  });

  it('resolves with an object exposing a close function', async () => {
    let pipe = uniquePipeName();
    let server = await createServer(pipe, () => {});
    cleanups.push(() => server.close().catch(() => {}));

    assert.strictEqual(typeof server, 'object');
    assert.strictEqual(typeof server.close, 'function');
  });

  it('listens on the given pipe so clients can connect', async () => {
    let pipe = uniquePipeName();
    let server = await createServer(pipe, () => {});
    cleanups.push(() => server.close().catch(() => {}));

    let {socket, connection} = await connectClient(pipe);
    cleanups.push(() => {
      connection.dispose();
      socket.destroy();
    });

    assert.ok(socket.writable);
  });

  it('calls setup with a message connection for each client', async () => {
    let pipe = uniquePipeName();
    let setupCalls = [];
    let server = await createServer(pipe, connection => {
      setupCalls.push(connection);
      connection.onRequest('ping', msg => 'pong:' + msg);
    });
    cleanups.push(() => server.close().catch(() => {}));

    let c1 = await connectClient(pipe);
    cleanups.push(() => {
      c1.connection.dispose();
      c1.socket.destroy();
    });
    let result = await c1.connection.sendRequest('ping', 'a');
    assert.strictEqual(result, 'pong:a');
    assert.strictEqual(setupCalls.length, 1);
    assert.strictEqual(typeof setupCalls[0].sendRequest, 'function');
    assert.strictEqual(typeof setupCalls[0].onRequest, 'function');

    let c2 = await connectClient(pipe);
    cleanups.push(() => {
      c2.connection.dispose();
      c2.socket.destroy();
    });
    let result2 = await c2.connection.sendRequest('ping', 'b');
    assert.strictEqual(result2, 'pong:b');
    assert.strictEqual(setupCalls.length, 2);
    assert.notStrictEqual(setupCalls[0], setupCalls[1]);
  });

  it('allows the server side to send notifications to the client', async () => {
    let pipe = uniquePipeName();
    let server = await createServer(pipe, connection => {
      connection.sendNotification('hello', {value: 42});
    });
    cleanups.push(() => server.close().catch(() => {}));

    let received = new Promise(resolve => {
      connectClient(pipe).then(({socket, connection}) => {
        cleanups.push(() => {
          connection.dispose();
          socket.destroy();
        });
        connection.onNotification('hello', params => resolve(params));
      });
    });

    let params = await received;
    assert.deepStrictEqual(params, {value: 42});
  });

  it('rejects when the server fails to listen', async () => {
    let pipe =
      process.platform === 'win32'
        ? '\\\\.\\pipe\\nonexistent-dir\\\\invalid\\pipe'
        : path.join(
            os.tmpdir(),
            `parcel-lh4-missing-${process.pid}-${Date.now()}`,
            'sub',
            'x.sock',
          );

    let error;
    try {
      let server = await createServer(pipe, () => {});
      cleanups.push(() => server.close().catch(() => {}));
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof Error, 'expected createServer to reject');
  });

  it('rejects when the pipe is already in use', async () => {
    let pipe = uniquePipeName();
    let first = await createServer(pipe, () => {});
    cleanups.push(() => first.close().catch(() => {}));

    let error;
    try {
      let second = await createServer(pipe, () => {});
      cleanups.push(() => second.close().catch(() => {}));
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof Error, 'expected second createServer to reject');
    assert.strictEqual(error.code, 'EADDRINUSE');
  });

  it('close() stops the server from accepting new connections', async () => {
    let pipe = uniquePipeName();
    let server = await createServer(pipe, () => {});

    await server.close();

    let error;
    try {
      let {socket, connection} = await connectClient(pipe);
      cleanups.push(() => {
        connection.dispose();
        socket.destroy();
      });
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof Error, 'expected connection to fail');
  });

  it('close() returns a promise that resolves to undefined', async () => {
    let pipe = uniquePipeName();
    let server = await createServer(pipe, () => {});

    let p = server.close();
    assert.ok(p instanceof Promise);
    assert.strictEqual(await p, undefined);
  });

  it('close() rejects if the server is already closed', async () => {
    let pipe = uniquePipeName();
    let server = await createServer(pipe, () => {});

    await server.close();

    let error;
    try {
      await server.close();
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof Error, 'expected second close to reject');
  });

  it('close() waits for open client connections to end', async () => {
    let pipe = uniquePipeName();
    let server = await createServer(pipe, () => {});

    let {socket, connection} = await connectClient(pipe);

    let closed = false;
    let closePromise = server.close().then(() => {
      closed = true;
    });

    await new Promise(resolve => setTimeout(resolve, 50));
    assert.strictEqual(closed, false);

    connection.dispose();
    socket.destroy();
    await closePromise;
    assert.strictEqual(closed, true);
  });

  after(() => {
    // best-effort removal of any leftover socket files
    if (process.platform !== 'win32') {
      try {
        for (let f of fs.readdirSync(os.tmpdir())) {
          if (f.startsWith(`parcel-lh4-${process.pid}-`)) {
            try {
              fs.unlinkSync(path.join(os.tmpdir(), f));
            } catch (e) {
              // ignore
            }
          }
        }
      } catch (e) {
        // ignore
      }
    }
  });
});
