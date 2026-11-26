import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Component, Fragment, options } from 'preact';
import { initDevTools } from '../devtools/src/devtools.js';

describe('initDevTools', () => {
	let originalDevtools;
	let hadDevtools;

	beforeEach(() => {
		hadDevtools = Object.prototype.hasOwnProperty.call(
			globalThis,
			'__PREACT_DEVTOOLS__'
		);
		originalDevtools = globalThis.__PREACT_DEVTOOLS__;
		delete globalThis.__PREACT_DEVTOOLS__;
	});

	afterEach(() => {
		if (hadDevtools) {
			globalThis.__PREACT_DEVTOOLS__ = originalDevtools;
		} else {
			delete globalThis.__PREACT_DEVTOOLS__;
		}
	});

	it('does nothing and does not throw when __PREACT_DEVTOOLS__ is not defined', () => {
		expect(() => initDevTools()).not.toThrow();
		expect(globalThis.__PREACT_DEVTOOLS__).toBeUndefined();
	});

	it('returns undefined', () => {
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact: vi.fn() };
		expect(initDevTools()).toBeUndefined();
	});

	it('calls attachPreact once when __PREACT_DEVTOOLS__ is present', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(1);
	});

	it('passes the version string, options, and Fragment/Component to attachPreact', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		const [version, passedOptions, renderers] = attachPreact.mock.calls[0];
		expect(version).toBe('11.0.0-beta.1');
		expect(passedOptions).toBe(options);
		expect(renderers).toEqual({ Fragment, Component });
		expect(renderers.Fragment).toBe(Fragment);
		expect(renderers.Component).toBe(Component);
	});

	it('calls attachPreact with this bound to the devtools hook', () => {
		let thisValue;
		const hook = {
			attachPreact: function () {
				thisValue = this;
			}
		};
		globalThis.__PREACT_DEVTOOLS__ = hook;

		initDevTools();

		expect(thisValue).toBe(hook);
	});

	it('does nothing when __PREACT_DEVTOOLS__ is falsy', () => {
		for (const value of [null, undefined, 0, '', false]) {
			globalThis.__PREACT_DEVTOOLS__ = value;
			expect(() => initDevTools()).not.toThrow();
		}
	});

	it('calls attachPreact each time it is invoked', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();
		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(2);
	});

	it('propagates errors thrown by attachPreact', () => {
		globalThis.__PREACT_DEVTOOLS__ = {
			attachPreact: () => {
				throw new Error('boom');
			}
		};

		expect(() => initDevTools()).toThrow('boom');
	});

	it('throws if the hook is present but has no attachPreact function', () => {
		globalThis.__PREACT_DEVTOOLS__ = {};

		expect(() => initDevTools()).toThrow(TypeError);
	});
});
