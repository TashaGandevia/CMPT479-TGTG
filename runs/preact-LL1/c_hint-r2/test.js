import { describe, it, expect, vi, afterEach } from 'vitest';
import { Component, Fragment, options } from 'preact';
import { initDevTools } from '../devtools/src/devtools.js';

describe('initDevTools', () => {
	afterEach(() => {
		delete globalThis.__PREACT_DEVTOOLS__;
	});

	it('does nothing and does not throw when __PREACT_DEVTOOLS__ is not defined', () => {
		delete globalThis.__PREACT_DEVTOOLS__;
		expect(() => initDevTools()).not.toThrow();
	});

	it('does nothing when __PREACT_DEVTOOLS__ is falsy', () => {
		globalThis.__PREACT_DEVTOOLS__ = null;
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

	it('passes the version string, options, and Fragment/Component to attachPreact', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		const [version, opts, classes] = attachPreact.mock.calls[0];
		expect(version).toBe('11.0.0-beta.1');
		expect(opts).toBe(options);
		expect(classes).toEqual({ Fragment, Component });
		expect(classes.Fragment).toBe(Fragment);
		expect(classes.Component).toBe(Component);
	});

	it('calls attachPreact each time initDevTools is invoked', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();
		initDevTools();

		expect(attachPreact).toHaveBeenCalledTimes(2);
	});

	it('calls attachPreact with the devtools object as `this`', () => {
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
