import { describe, it, expect, vi, afterEach } from 'vitest';
import { Component, Fragment, options } from 'preact';
import { initDevTools } from '../devtools/src/devtools.js';

describe('initDevTools', () => {
	afterEach(() => {
		delete globalThis.__PREACT_DEVTOOLS__;
	});

	it('does nothing when __PREACT_DEVTOOLS__ is not defined', () => {
		delete globalThis.__PREACT_DEVTOOLS__;
		expect(() => initDevTools()).not.toThrow();
		expect(initDevTools()).toBeUndefined();
	});

	it('does nothing when __PREACT_DEVTOOLS__ is falsy', () => {
		globalThis.__PREACT_DEVTOOLS__ = null;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = 0;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = '';
		expect(() => initDevTools()).not.toThrow();
	});

	it('calls attachPreact once with version, options and Fragment/Component', () => {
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

	it('calls attachPreact on every invocation', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();
		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(2);
	});

	it('calls attachPreact as a method of the devtools hook', () => {
		const hook = {
			self: null,
			attachPreact() {
				this.self = this;
			}
		};
		globalThis.__PREACT_DEVTOOLS__ = hook;

		initDevTools();

		expect(hook.self).toBe(hook);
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
