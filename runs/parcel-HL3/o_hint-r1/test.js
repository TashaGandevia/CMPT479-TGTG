import assert from 'assert';
import sinon from 'sinon';
import {validateSchema} from '@parcel/utils';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig (image transformer)', function () {
  afterEach(function () {
    sinon.restore();
  });

  it('delegates to validateSchema.diagnostic with the expected arguments', function () {
    let stub = sinon.stub(validateSchema, 'diagnostic');
    let data = {webp: {quality: 50}};
    let filePath = '/some/path/package.json';

    validateConfig(data, filePath);

    assert.strictEqual(stub.callCount, 1);
    let args = stub.firstCall.args;
    assert.ok(args[0] && typeof args[0] === 'object', 'schema is an object');
    assert.deepStrictEqual(args[1], {data, filePath});
    assert.strictEqual(args[2], '@parcel/transformer-image');
    assert.strictEqual(args[3], 'Invalid sharp config');
  });

  it('returns undefined when validation passes', function () {
    sinon.stub(validateSchema, 'diagnostic');
    assert.strictEqual(validateConfig({}, 'config.json'), undefined);
  });

  it('propagates errors thrown by validateSchema.diagnostic', function () {
    let error = new Error('boom');
    sinon.stub(validateSchema, 'diagnostic').throws(error);

    assert.throws(
      () => validateConfig({}, 'config.json'),
      err => err === error,
    );
  });

  it('does not throw for an empty config object', function () {
    assert.doesNotThrow(() => validateConfig({}, 'config.json'));
  });

  it('throws a diagnostic error for data that is not an object', function () {
    let thrown;
    try {
      validateConfig('not an object', 'config.json');
    } catch (e) {
      thrown = e;
    }
    assert.ok(thrown, 'expected validateConfig to throw');
    if (Array.isArray(thrown.diagnostics)) {
      assert.ok(thrown.diagnostics.length > 0);
      assert.strictEqual(thrown.diagnostics[0].origin, '@parcel/transformer-image');
      assert.strictEqual(thrown.diagnostics[0].message, 'Invalid sharp config');
    }
  });
});
