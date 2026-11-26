import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from '../src/index.js';
import { useState } from '../hooks/src/index.js';

if (typeof globalThis.document === 'undefined') {
	globalThis.document = {};
}

const tick = () => new Promise(r => setTimeout(r, 20));

function setup(initial) {
	const ctx = { renders: 0 };
	function Comp() {
		const [state, setState] = useState(initial);
		ctx.state = state;
		ctx.setState = setState;
		ctx.renders++;
		return null;
	}
	const parent = {};
	render(createElement(Comp), parent);
	return ctx;
}

describe('invokeOrReturn (via useState)', () => {
	it('returns a non-function initial state as-is', () => {
		expect(setup(5).state).toBe(5);
		expect(setup('abc').state).toBe('abc');
		const obj = { a: 1 };
		expect(setup(obj).state).toBe(obj);
	});

	it('returns falsy non-function initial values unchanged', () => {
		expect(setup(0).state).toBe(0);
		expect(setup(false).state).toBe(false);
		expect(setup(null).state).toBe(null);
		expect(setup(undefined).state).toBe(undefined);
		expect(setup('').state).toBe('');
	});

	it('invokes a function initial state and uses its return value', () => {
		const init = vi.fn(() => 42);
		const ctx = setup(init);
		expect(ctx.state).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('calls function initial state with undefined as argument', () => {
		const init = vi.fn(() => 1);
		setup(init);
		expect(init.mock.calls[0][0]).toBeUndefined();
	});

	it('does not call lazy initial function again on rerender', async () => {
		const init = vi.fn(() => 1);
		const ctx = setup(init);
		ctx.setState(2);
		await tick();
		expect(ctx.state).toBe(2);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('setter with a non-function value sets that value', async () => {
		const ctx = setup(1);
		ctx.setState(10);
		await tick();
		expect(ctx.state).toBe(10);
	});

	it('setter with an object value returns the same reference', async () => {
		const ctx = setup(null);
		const obj = { x: 1 };
		ctx.setState(obj);
		await tick();
		expect(ctx.state).toBe(obj);
	});

	it('setter with null / 0 / false / empty string sets those values', async () => {
		const ctx = setup(1);
		ctx.setState(0);
		await tick();
		expect(ctx.state).toBe(0);
		ctx.setState(null);
		await tick();
		expect(ctx.state).toBe(null);
		ctx.setState(false);
		await tick();
		expect(ctx.state).toBe(false);
		ctx.setState('');
		await tick();
		expect(ctx.state).toBe('');
	});

	it('setter with a function calls it with the current state', async () => {
		const ctx = setup(3);
		const updater = vi.fn(prev => prev + 1);
		ctx.setState(updater);
		await tick();
		expect(updater).toHaveBeenCalledWith(3);
		expect(ctx.state).toBe(4);
	});

	it('uses the function return value as new state, without invoking it further', async () => {
		const ctx = setup(1);
		const inner = vi.fn();
		ctx.setState(() => inner);
		await tick();
		expect(ctx.state).toBe(inner);
		expect(inner).not.toHaveBeenCalled();
	});

	it('functional updates chain on the latest state', async () => {
		const ctx = setup(0);
		ctx.setState(p => p + 1);
		ctx.setState(p => p + 1);
		await tick();
		expect(ctx.state).toBe(2);
	});

	it('function updater can return undefined', async () => {
		const ctx = setup(1);
		ctx.setState(() => undefined);
		await tick();
		expect(ctx.state).toBeUndefined();
	});
});
