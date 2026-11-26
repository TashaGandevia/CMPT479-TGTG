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

	it('passes the version string as the first argument', () => {
		const attachPreact = vi.fn();
		globalThis.__PREACT_DEVTOOLS__ = { attachPreact };

		initDevTools();

		expect(attachPreact.mock.calls[0][0]).toBe('11.0.0-beta.1');
	});

	it('passes preact options as the second argument', () => {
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
		expect(third.Fragment).toBe(Fragment);
		expect(third.Component).toBe(Component);
		expect(Object.keys(third).sort()).toEqual(['Component', 'Fragment']);
	});

	it('calls attachPreact with the devtools object as `this`', () => {
		const devtools = {
			attachPreact: vi.fn(function () {
				return this;
			})
		};
		globalThis.__PREACT_DEVTOOLS__ = devtools;

		initDevTools();

		expect(devtools.attachPreact.mock.contexts[0]).toBe(devtools);
	});

	it('does not call attachPreact when __PREACT_DEVTOOLS__ is falsy', () => {
		for (const falsy of [undefined, null, 0, '', false]) {
			globalThis.__PREACT_DEVTOOLS__ = falsy;
			expect(() => initDevTools()).not.toThrow();
		}
	});

	it('calls attachPreact every time it is invoked', () => {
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
});
