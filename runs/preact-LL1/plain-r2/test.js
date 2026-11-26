import { describe, it, expect, vi, afterEach } from 'vitest';
import { Component, Fragment, options } from 'preact';
import { initDevTools } from '../devtools/src/devtools.js';

describe('initDevTools', () => {
	const original = globalThis.__PREACT_DEVTOOLS__;
	const hadOriginal = '__PREACT_DEVTOOLS__' in globalThis;

	afterEach(() => {
		if (hadOriginal) {
			globalThis.__PREACT_DEVTOOLS__ = original;
		} else {
			delete globalThis.__PREACT_DEVTOOLS__;
		}
	});

	it('does nothing and does not throw when __PREACT_DEVTOOLS__ is not defined', () => {
		delete globalThis.__PREACT_DEVTOOLS__;
		expect(() => initDevTools()).not.toThrow();
	});

	it('does nothing when __PREACT_DEVTOOLS__ is falsy', () => {
		globalThis.__PREACT_DEVTOOLS__ = null;
		expect(() => initDevTools()).not.toThrow();
		globalThis.__PREACT_DEVTOOLS__ = undefined;
		expect(() => initDevTools()).not.toThrow();
		globalThis.__PREACT_DEVTOOLS__ = 0;
		expect(() => initDevTools()).not.toThrow();
	});

	it('calls attachPreact once when __PREACT_DEVTOOLS__ is present', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(1);
	});

	it('passes the version, options, and Fragment/Component to attachPreact', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		const args = attachPreact.mock.calls[0];
		expect(args[0]).toBe('11.0.0-beta.1');
		expect(args[1]).toBe(options);
		expect(args[2]).toEqual({ Fragment, Component });
		expect(args[2].Fragment).toBe(Fragment);
		expect(args[2].Component).toBe(Component);
	});

	it('calls attachPreact with the devtools object as `this`', () => {
		let thisValue;
		const devtools = {
			attachPreact() {
				thisValue = this;
			}
		};
		globalThis.__PREACT_DEVTOOLS__ = devtools;

		initDevTools();

		expect(thisValue).toBe(devtools);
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
			attachPreact() {
				throw new Error('boom');
			}
		};

		expect(() => initDevTools()).toThrow('boom');
	});

	it('returns undefined', () => {
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact: vi.fn(() => 'x') };
		expect(initDevTools()).toBeUndefined();
	});
});
