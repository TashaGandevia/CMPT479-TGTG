import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig (image transformer)', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('delegation to validateSchema.diagnostic', () => {
    it('calls validateSchema.diagnostic once', () => {
      const stub = sinon.stub(validateSchema, 'diagnostic');
      validateConfig({}, '/path/to/config.json');
      assert.strictEqual(stub.callCount, 1);
    });

    it('passes data and filePath in the second argument', () => {
      const stub = sinon.stub(validateSchema, 'diagnostic');
      const data = {webp: {quality: 50}};
      const filePath = '/some/dir/.sharprc';
      validateConfig(data, filePath);

      const args = stub.firstCall.args;
      assert.strictEqual(args[1].data, data);
      assert.strictEqual(args[1].filePath, filePath);
    });

    it('passes the origin and message', () => {
      const stub = sinon.stub(validateSchema, 'diagnostic');
      validateConfig({}, 'file.json');

      const args = stub.firstCall.args;
      assert.strictEqual(args[2], '@parcel/transformer-image');
      assert.strictEqual(args[3], 'Invalid sharp config');
    });

    it('passes a schema object as the first argument', () => {
      const stub = sinon.stub(validateSchema, 'diagnostic');
      validateConfig({}, 'file.json');

      const schema = stub.firstCall.args[0];
      assert.ok(schema != null);
      assert.strictEqual(typeof schema, 'object');
    });

    it('propagates errors thrown by validateSchema.diagnostic', () => {
      const error = new Error('boom');
      sinon.stub(validateSchema, 'diagnostic').throws(error);
      assert.throws(() => validateConfig({}, 'file.json'), error);
    });

    it('returns undefined', () => {
      sinon.stub(validateSchema, 'diagnostic');
      assert.strictEqual(validateConfig({}, 'file.json'), undefined);
    });
  });

  describe('real schema validation', () => {
    it('does not throw for an empty config object', () => {
      assert.doesNotThrow(() => validateConfig({}, 'file.json'));
    });

    it('throws for a non-object config (string)', () => {
      assert.throws(() => validateConfig('not an object', 'file.json'));
    });

    it('throws for a non-object config (number)', () => {
      assert.throws(() => validateConfig(42, 'file.json'));
    });

    it('includes the error message in the thrown error', () => {
      try {
        validateConfig('invalid', 'file.json');
        assert.fail('expected validateConfig to throw');
      } catch (e) {
        assert.ok(
          String(e.message).includes('Invalid sharp config'),
          'message was: ' + e.message,
        );
      }
    });
  });
});
