import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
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
	});

	afterEach(() => {
		if (hadDevtools) {
			globalThis.__PREACT_DEVTOOLS__ = originalDevtools;
		} else {
			delete globalThis.__PREACT_DEVTOOLS__;
		}
	});

	it('calls attachPreact with version, options and constructors when hook exists', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(1);
		const args = attachPreact.mock.calls[0];
		expect(args[0]).toBe('11.0.0-beta.1');
		expect(args[1]).toBe(options);
		expect(args[2]).toEqual({ Fragment, Component });
		expect(args[2].Fragment).toBe(Fragment);
		expect(args[2].Component).toBe(Component);
	});

	it('does nothing when the hook is not defined', () => {
		delete globalThis.__PREACT_DEVTOOLS__;
		expect(() => initDevTools()).not.toThrow();
		expect(initDevTools()).toBeUndefined();
	});

	it('does nothing when the hook is falsy', () => {
		globalThis.__PREACT_DEVTOOLS__ = null;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = 0;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = undefined;
		expect(() => initDevTools()).not.toThrow();
	});

	it('calls attachPreact each time it is invoked', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();
		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(2);
	});

	it('propagates errors thrown by attachPreact', () => {
		const err = new Error('boom');
		globalThis.__PREACT_DEVTOOLS__ = {
			attachPreact: () => {
				throw err;
			}
		};

		expect(() => initDevTools()).toThrow(err);
	});

	it('throws if hook is truthy but lacks attachPreact', () => {
		globalThis.__PREACT_DEVTOOLS__ = {};
		expect(() => initDevTools()).toThrow();
	});

	it('calls attachPreact as a method of the hook object', () => {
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
});
