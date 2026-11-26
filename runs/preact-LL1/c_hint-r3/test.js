import { describe, it, expect, vi, afterEach } from 'vitest';
import { Component, Fragment, options } from 'preact';
import { initDevTools } from '../devtools/src/devtools.js';

describe('initDevTools', () => {
	const hadOriginal = Object.prototype.hasOwnProperty.call(
		globalThis,
		'__PREACT_DEVTOOLS__'
	);
	const original = globalThis.__PREACT_DEVTOOLS__;

	afterEach(() => {
		if (hadOriginal) {
			globalThis.__PREACT_DEVTOOLS__ = original;
		} else {
			delete globalThis.__PREACT_DEVTOOLS__;
		}
	});

	it('calls attachPreact with version, options and constructors when the hook exists', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(1);
		expect(attachPreact).toHaveBeenCalledWith('11.0.0-beta.1', options, {
			Fragment,
			Component
		});
	});

	it('passes the exact same options object and classes (by reference)', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		const args = attachPreact.mock.calls[0];
		expect(args[1]).toBe(options);
		expect(args[2].Fragment).toBe(Fragment);
		expect(args[2].Component).toBe(Component);
	});

	it('does nothing and does not throw when the hook is not defined', () => {
		delete globalThis.__PREACT_DEVTOOLS__;
		expect(() => initDevTools()).not.toThrow();
	});

	it('does nothing when the hook is falsy', () => {
		globalThis.__PREACT_DEVTOOLS__ = null;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = undefined;
		expect(() => initDevTools()).not.toThrow();

		globalThis.__PREACT_DEVTOOLS__ = 0;
		expect(() => initDevTools()).not.toThrow();
	});

	it('throws if the hook is truthy but has no attachPreact function', () => {
		globalThis.__PREACT_DEVTOOLS__ = {};
		expect(() => initDevTools()).toThrow();
	});

	it('calls attachPreact each time it is invoked', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();
		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(2);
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
