import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Component, Fragment, options } from 'preact';
import { initDevTools } from '../devtools/src/devtools.js';

describe('initDevTools', () => {
	let originalHook;
	let hadHook;

	beforeEach(() => {
		hadHook = Object.prototype.hasOwnProperty.call(
			globalThis,
			'__PREACT_DEVTOOLS__'
		);
		originalHook = globalThis.__PREACT_DEVTOOLS__;
		delete globalThis.__PREACT_DEVTOOLS__;
	});

	afterEach(() => {
		if (hadHook) {
			globalThis.__PREACT_DEVTOOLS__ = originalHook;
		} else {
			delete globalThis.__PREACT_DEVTOOLS__;
		}
	});

	it('does nothing and does not throw when the devtools hook is absent', () => {
		expect(globalThis.__PREACT_DEVTOOLS__).toBeUndefined();
		expect(() => initDevTools()).not.toThrow();
		expect(initDevTools()).toBeUndefined();
	});

	it('does nothing when the devtools hook is falsy', () => {
		globalThis.__PREACT_DEVTOOLS__ = null;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = 0;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = '';
		expect(() => initDevTools()).not.toThrow();
	});

	it('calls attachPreact once when the hook is present', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(1);
	});

	it('passes the version string as the first argument', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact.mock.calls[0][0]).toBe('11.0.0-beta.1');
	});

	it('passes the preact options object as the second argument', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact.mock.calls[0][1]).toBe(options);
	});

	it('passes Fragment and Component as the third argument', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		const third = attachPreact.mock.calls[0][2];
		expect(third).toEqual({ Fragment, Component });
		expect(third.Fragment).toBe(Fragment);
		expect(third.Component).toBe(Component);
	});

	it('calls attachPreact with the hook as `this`', () => {
		let receiver;
		const hook = {
			attachPreact() {
				receiver = this;
			}
		};
		globalThis.__PREACT_DEVTOOLS__ = hook;

		initDevTools();

		expect(receiver).toBe(hook);
	});

	it('calls attachPreact again on each invocation', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();
		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(2);
	});

	it('propagates errors thrown by attachPreact', () => {
		globalThis.__PREACT_DEVTOOLS__ = {
			attachPreact() {
				throw new Error('boom');
			}
		};

		expect(() => initDevTools()).toThrow('boom');
	});
});
