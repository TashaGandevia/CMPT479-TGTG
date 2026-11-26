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
    it('calls validateSchema.diagnostic once with the schema, data/filePath, origin and message', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');
      const data = {foo: 'bar'};
      const filePath = '/some/path/.sharprc';

      validateConfig(data, filePath);

      assert.strictEqual(stub.callCount, 1);
      const args = stub.firstCall.args;
      assert.strictEqual(typeof args[0], 'object');
      assert.notStrictEqual(args[0], null);
      assert.deepStrictEqual(args[1], {data, filePath});
      assert.strictEqual(args[1].data, data);
      assert.strictEqual(args[2], '@parcel/transformer-image');
      assert.strictEqual(args[3], 'Invalid sharp config');
    });

    it('passes the same schema object on every call', function () {
      const stub = sandbox.stub(validateSchema, 'diagnostic');

      validateConfig({}, 'a.json');
      validateConfig({}, 'b.json');

      assert.strictEqual(stub.callCount, 2);
      assert.strictEqual(stub.firstCall.args[0], stub.secondCall.args[0]);
      assert.strictEqual(stub.firstCall.args[1].filePath, 'a.json');
      assert.strictEqual(stub.secondCall.args[1].filePath, 'b.json');
    });

    it('propagates errors thrown by validateSchema.diagnostic', function () {
      const error = new Error('boom');
      sandbox.stub(validateSchema, 'diagnostic').throws(error);

      assert.throws(
        () => validateConfig({}, 'x.json'),
        err => err === error,
      );
    });

    it('returns undefined when validation passes', function () {
      sandbox.stub(validateSchema, 'diagnostic').returns(undefined);
      assert.strictEqual(validateConfig({}, 'x.json'), undefined);
    });
  });

  describe('with the real schema', function () {
    it('does not throw for an empty config object', function () {
      assert.doesNotThrow(() => validateConfig({}, 'sharp.json'));
    });

    it('throws a diagnostic error for data that is not an object', function () {
      assert.throws(
        () => validateConfig('not an object', 'sharp.json'),
        err => {
          assert.ok(err instanceof Error);
          assert.ok(Array.isArray(err.diagnostics));
          assert.ok(err.diagnostics.length > 0);
          assert.strictEqual(
            err.diagnostics[0].origin,
            '@parcel/transformer-image',
          );
          assert.ok(
            String(err.diagnostics[0].message).includes('Invalid sharp config'),
          );
          return true;
        },
      );
    });
  });
});
