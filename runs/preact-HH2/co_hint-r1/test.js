// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

vi.mock('preact', async () => {
	return await import('../src/index.js');
});

import { render, createElement } from '../src/index.js';
import { useState } from '../hooks/src/index.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function setup(initial) {
	const scratch = document.createElement('div');
	const ctx = { renders: 0, value: undefined, set: undefined, scratch };
	function App() {
		const [s, set] = useState(initial);
		ctx.renders++;
		ctx.value = s;
		ctx.set = set;
		return createElement('div', null, String(s));
	}
	render(createElement(App), scratch);
	return ctx;
}

describe('invokeOrReturn (via useState)', () => {
	it('returns a non-function initial state as-is', () => {
		expect(setup(5).value).toBe(5);
		expect(setup('abc').value).toBe('abc');
		const obj = { a: 1 };
		expect(setup(obj).value).toBe(obj);
	});

	it('returns falsy non-function initial values as-is', () => {
		expect(setup(0).value).toBe(0);
		expect(setup(null).value).toBe(null);
		expect(setup(undefined).value).toBe(undefined);
		expect(setup('').value).toBe('');
		expect(setup(false).value).toBe(false);
	});

	it('invokes a function initial state with undefined and uses the result', () => {
		const init = vi.fn(() => 42);
		const ctx = setup(init);
		expect(ctx.value).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
		expect(init.mock.calls[0][0]).toBeUndefined();
	});

	it('does not invoke the initial function again on re-render', async () => {
		const init = vi.fn(() => 1);
		const ctx = setup(init);
		ctx.set(2);
		await tick();
		expect(ctx.value).toBe(2);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('returns a non-function update value as the new state', async () => {
		const ctx = setup(1);
		ctx.set(10);
		await tick();
		expect(ctx.value).toBe(10);
		expect(ctx.scratch.innerHTML).toBe('<div>10</div>');
	});

	it('calls a function update with the current state', async () => {
		const ctx = setup(3);
		const updater = vi.fn(prev => prev * 2);
		ctx.set(updater);
		await tick();
		expect(updater).toHaveBeenCalledTimes(1);
		expect(updater.mock.calls[0][0]).toBe(3);
		expect(ctx.value).toBe(6);
	});

	it('applies successive function updates on the latest state', async () => {
		const ctx = setup(1);
		ctx.set(prev => prev + 1);
		await tick();
		ctx.set(prev => prev + 10);
		await tick();
		expect(ctx.value).toBe(12);
	});

	it('uses the function return value even if undefined', async () => {
		const ctx = setup(7);
		ctx.set(() => undefined);
		await tick();
		expect(ctx.value).toBeUndefined();
	});

	it('supports falsy non-function update values', async () => {
		const ctx = setup(7);
		ctx.set(0);
		await tick();
		expect(ctx.value).toBe(0);
		ctx.set(null);
		await tick();
		expect(ctx.value).toBe(null);
	});

	it('does not re-render when function update returns the same state', async () => {
		const ctx = setup(5);
		const before = ctx.renders;
		ctx.set(prev => prev);
		await tick();
		expect(ctx.renders).toBe(before);
		expect(ctx.value).toBe(5);
	});
});
