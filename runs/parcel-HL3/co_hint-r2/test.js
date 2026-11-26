import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig (image transformer)', function () {
  let sandbox;

  beforeEach(function () {
    sandbox = sinon.createSandbox();
  });

  afterEach(function () {
    sandbox.restore();
  });

  describe('delegation to validateSchema.diagnostic', function () {
    it('calls validateSchema.diagnostic exactly once', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      validateConfig({}, '/path/to/.sharprc');
      assert.strictEqual(stub.callCount, 1);
    });

    it('passes the data and filePath as the second argument', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      const data = {png: {quality: 80}};
      const filePath = '/some/dir/.sharprc';
      validateConfig(data, filePath);

      const args = stub.firstCall.args;
      assert.strictEqual(args[1].data, data);
      assert.strictEqual(args[1].filePath, filePath);
    });

    it('passes the origin and message', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      validateConfig({}, 'file.json');

      const args = stub.firstCall.args;
      assert.strictEqual(args[2], '@parcel/transformer-image');
      assert.strictEqual(args[3], 'Invalid sharp config');
    });

    it('passes an object schema as the first argument', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      validateConfig({}, 'file.json');

      const schema = stub.firstCall.args[0];
      assert.ok(schema && typeof schema === 'object');
      assert.strictEqual(schema.type, 'object');
    });

    it('propagates errors thrown by validateSchema.diagnostic', function () {
      const err = new Error('boom');
      sandbox.stub(validateSchema, 'diagnostic').throws(err);
      assert.throws(() => validateConfig({}, 'file.json'), err);
    });

    it('returns undefined', function () {
      sandbox.stub(validateSchema, 'diagnostic');
      assert.strictEqual(validateConfig({}, 'file.json'), undefined);
    });
  });

  describe('with the real schema validation', function () {
    it('does not throw for an empty config object', function () {
      assert.doesNotThrow(() => validateConfig({}, 'file.json'));
    });

    it('throws for a string config', function () {
      assert.throws(() => validateConfig('not an object', 'file.json'));
    });

    it('throws for a numeric config', function () {
      assert.throws(() => validateConfig(42, 'file.json'));
    });

    it('throws a diagnostic error carrying the origin and message', function () {
      let error;
      try {
        validateConfig('not an object', 'file.json');
      } catch (e) {
        error = e;
      }
      assert.ok(error, 'expected an error to be thrown');
      assert.ok(Array.isArray(error.diagnostics));
      assert.ok(error.diagnostics.length > 0);
      assert.strictEqual(error.diagnostics[0].origin, '@parcel/transformer-image');
      assert.strictEqual(error.diagnostics[0].message, 'Invalid sharp config');
    });
  });
});
