// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

vi.mock('preact', async () => {
	return await import('../src/index.js');
});

import { createElement, render } from '../src/index.js';
import { useState } from '../hooks/src/index.js';

const tick = () => new Promise(r => setTimeout(r, 0));

function setup(initial) {
	const scratch = document.createElement('div');
	document.body.appendChild(scratch);
	const ref = { state: undefined, set: undefined, renders: 0 };
	function App() {
		const [s, set] = useState(initial);
		ref.state = s;
		ref.set = set;
		ref.renders++;
		return createElement('div', null, 'x');
	}
	render(createElement(App), scratch);
	return ref;
}

describe('invokeOrReturn (via useState)', () => {
	it('returns a non-function initial state as is', () => {
		expect(setup(5).state).toBe(5);
		expect(setup('abc').state).toBe('abc');
		expect(setup(null).state).toBe(null);
		expect(setup(undefined).state).toBe(undefined);
		const obj = { a: 1 };
		expect(setup(obj).state).toBe(obj);
	});

	it('invokes a function initial state (lazy init) and uses its result', () => {
		const init = vi.fn(() => 42);
		const ref = setup(init);
		expect(ref.state).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
		expect(init).toHaveBeenCalledWith(undefined);
	});

	it('returns a non-function value passed to the setter', async () => {
		const ref = setup(1);
		ref.set(7);
		await tick();
		expect(ref.state).toBe(7);
		const obj = { b: 2 };
		ref.set(obj);
		await tick();
		expect(ref.state).toBe(obj);
	});

	it('invokes a function passed to the setter with the current state', async () => {
		const ref = setup(10);
		const updater = vi.fn(prev => prev + 5);
		ref.set(updater);
		await tick();
		expect(updater).toHaveBeenCalledWith(10);
		expect(ref.state).toBe(15);
	});

	it('handles falsy non-function values', async () => {
		const ref = setup(3);
		ref.set(0);
		await tick();
		expect(ref.state).toBe(0);
		ref.set(null);
		await tick();
		expect(ref.state).toBe(null);
		ref.set('');
		await tick();
		expect(ref.state).toBe('');
	});

	it('chains functional updates using the latest state', async () => {
		const ref = setup(1);
		ref.set(p => p + 1);
		ref.set(p => p * 10);
		await tick();
		expect(ref.state).toBe(20);
	});

	it('uses the function result even if it returns a function', async () => {
		const ref = setup(0);
		const inner = () => 'inner';
		ref.set(() => inner);
		await tick();
		expect(ref.state).toBe(inner);
	});
});
