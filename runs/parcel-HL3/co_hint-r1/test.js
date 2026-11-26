import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig', function () {
  afterEach(function () {
    sinon.restore();
  });

  describe('delegation to validateSchema.diagnostic', function () {
    it('calls validateSchema.diagnostic once with the data, file path, origin and message', function () {
      const stub = sinon.stub(validateSchema, 'diagnostic');
      const data = {webp: {quality: 50}};
      const filePath = '/some/path/.sharprc';

      validateConfig(data, filePath);

      assert.strictEqual(stub.callCount, 1);
      const args = stub.firstCall.args;
      assert.ok(args[0] && typeof args[0] === 'object', 'schema is an object');
      assert.deepStrictEqual(args[1], {data, filePath});
      assert.strictEqual(args[2], '@parcel/transformer-image');
      assert.strictEqual(args[3], 'Invalid sharp config');
    });

    it('passes the exact same data reference through', function () {
      const stub = sinon.stub(validateSchema, 'diagnostic');
      const data = {};

      validateConfig(data, 'config.json');

      assert.strictEqual(stub.firstCall.args[1].data, data);
      assert.strictEqual(stub.firstCall.args[1].filePath, 'config.json');
    });

    it('returns undefined', function () {
      sinon.stub(validateSchema, 'diagnostic').returns('something');
      const result = validateConfig({}, 'config.json');
      assert.strictEqual(result, undefined);
    });

    it('propagates errors thrown by validateSchema.diagnostic', function () {
      const error = new Error('boom');
      sinon.stub(validateSchema, 'diagnostic').throws(error);

      assert.throws(
        () => validateConfig({}, 'config.json'),
        err => err === error,
      );
    });
  });

  describe('with the real schema validation', function () {
    it('does not throw for an empty config', function () {
      assert.doesNotThrow(() => validateConfig({}, '/path/.sharprc'));
    });

    it('throws for a config that is not an object', function () {
      assert.throws(() => validateConfig('not an object', '/path/.sharprc'));
    });

    it('throws a diagnostic mentioning the origin for invalid config', function () {
      let thrown;
      try {
        validateConfig(42, '/path/.sharprc');
      } catch (e) {
        thrown = e;
      }
      assert.ok(thrown, 'expected an error to be thrown');
      assert.ok(Array.isArray(thrown.diagnostics), 'has diagnostics');
      assert.strictEqual(thrown.diagnostics[0].origin, '@parcel/transformer-image');
      assert.strictEqual(thrown.diagnostics[0].message, 'Invalid sharp config');
    });
  });
});
