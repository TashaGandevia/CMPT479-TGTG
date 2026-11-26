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

	it('calls attachPreact once when __PREACT_DEVTOOLS__ is defined', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(1);
	});

	it('passes the version, options and Fragment/Component to attachPreact', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		const [version, passedOptions, helpers] = attachPreact.mock.calls[0];
		expect(version).toBe('11.0.0-beta.1');
		expect(passedOptions).toBe(options);
		expect(helpers).toEqual({ Fragment, Component });
		expect(helpers.Fragment).toBe(Fragment);
		expect(helpers.Component).toBe(Component);
	});

	it('calls attachPreact each time it is invoked', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();
		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(2);
	});

	it('calls attachPreact as a method on the devtools object', () => {
		let receiver;
		const devtools = {
			attachPreact() {
				receiver = this;
			}
		};
		globalThis.__PREACT_DEVTOOLS__ = devtools;

		initDevTools();

		expect(receiver).toBe(devtools);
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
