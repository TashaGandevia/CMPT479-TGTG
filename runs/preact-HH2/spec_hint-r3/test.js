import { describe, it, expect } from 'vitest';
import { h, render } from 'preact';
import { useState } from '../hooks/src/index.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 20));

function setup(initial) {
	const api = { renders: 0 };
	function Comp() {
		const [state, setState] = useState(initial);
		api.state = state;
		api.setState = setState;
		api.renders++;
		return null;
	}
	const container = {};
	render(h(Comp), container);
	return api;
}

describe('invokeOrReturn (via useState)', () => {
	it('returns a non-function initial state as-is', () => {
		expect(setup(5).state).toBe(5);
		expect(setup('abc').state).toBe('abc');
		expect(setup(null).state).toBe(null);
		expect(setup(undefined).state).toBe(undefined);
		expect(setup(0).state).toBe(0);
		expect(setup(false).state).toBe(false);
	});

	it('returns the same object reference for object initial state', () => {
		const obj = { a: 1 };
		expect(setup(obj).state).toBe(obj);
	});

	it('invokes a function initial state and uses its return value', () => {
		const api = setup(() => 42);
		expect(api.state).toBe(42);
	});

	it('calls a function initial state with undefined', () => {
		let received = 'unset';
		const api = setup(arg => {
			received = arg;
			return 1;
		});
		expect(received).toBe(undefined);
		expect(api.state).toBe(1);
	});

	it('sets a plain value passed to setState', async () => {
		const api = setup(1);
		api.setState(7);
		await tick();
		expect(api.state).toBe(7);
	});

	it('calls a function passed to setState with the current state', async () => {
		const api = setup(1);
		const seen = [];
		api.setState(prev => {
			seen.push(prev);
			return prev + 10;
		});
		await tick();
		expect(seen).toEqual([1]);
		expect(api.state).toBe(11);
	});

	it('passes the latest state to successive functional updates', async () => {
		const api = setup(1);
		api.setState(x => x + 1);
		await tick();
		api.setState(x => x * 10);
		await tick();
		expect(api.state).toBe(20);
	});

	it('accepts falsy plain values', async () => {
		const api = setup(5);
		api.setState(0);
		await tick();
		expect(api.state).toBe(0);
		api.setState('');
		await tick();
		expect(api.state).toBe('');
		api.setState(false);
		await tick();
		expect(api.state).toBe(false);
		api.setState(null);
		await tick();
		expect(api.state).toBe(null);
	});

	it('uses the return value of a function even if it is undefined', async () => {
		const api = setup(5);
		api.setState(() => undefined);
		await tick();
		expect(api.state).toBe(undefined);
	});

	it('uses the return value of a function even if it returns a function', async () => {
		const inner = () => 'inner';
		const api = setup(5);
		api.setState(() => inner);
		await tick();
		expect(api.state).toBe(inner);
	});

	it('stores object values by reference', async () => {
		const obj = { x: 1 };
		const api = setup(null);
		api.setState(obj);
		await tick();
		expect(api.state).toBe(obj);
	});
});
