'use strict';
var assert = require('assert');
var PassThrough = require('stream').PassThrough;
var pause = require('../lib/plugins/pre/pause');

// pauseStream is private, so it is reached through the exported pause() handler.
function pausedStream() {
    var stream = new PassThrough();
    var calledNext = false;
    pause()(stream, {}, function () { calledNext = true; });
    assert.strictEqual(calledNext, true);
    return stream;
}

describe('pauseStream (via pause)', function () {
    it('pauses the stream and buffers data', function () {
        var stream = pausedStream();
        assert.strictEqual(stream.__rstfyPaused, true);
        assert.strictEqual(stream.__rstfyEnded, false);
        stream.emit('data', 'a');
        assert.deepStrictEqual(stream.__buffered, ['a']);
    });

    it('replays buffered data on resume', function () {
        var stream = pausedStream();
        stream.emit('data', 'a');
        stream.emit('data', 'b');
        stream.resume();
        var seen = [];
        stream.on('data', function (c) { seen.push(c); });
        stream.emit('data', 'c');
        assert.deepStrictEqual(seen, ['c']);
        assert.strictEqual(stream.__buffered.length, 0);
    });

    it('re-emits end after resume if the stream ended while paused', function () {
        var stream = pausedStream();
        var ended = 0;
        stream.emit('end');
        assert.strictEqual(stream.__rstfyEnded, true);
        stream.on('end', function () { ended++; });
        stream.resume();
        assert.strictEqual(ended, 1);
    });
});