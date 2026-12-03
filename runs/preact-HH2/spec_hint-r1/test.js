import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from 'preact';
import { useState } from '../hooks/src/index.js';

function createParent() {
	return {
		nodeType: 1,
		nodeName: 'DIV',
		childNodes: [],
		firstChild: null,
		appendChild() {},
		insertBefore() {},
		removeChild() {}
	};
}

const tick = () => new Promise(resolve => setTimeout(resolve, 20));

function mount(initial) {
	const api = { renders: 0 };
	function Comp() {
		const [value, setValue] = useState(initial);
		api.value = value;
		api.setValue = setValue;
		api.renders++;
		return null;
	}
	render(createElement(Comp, null), createParent());
	return api;
}

describe('invokeOrReturn (via useState)', () => {
	it('returns a non-function initial value as-is', () => {
		expect(mount(5).value).toBe(5);
		expect(mount('abc').value).toBe('abc');
		expect(mount(true).value).toBe(true);
	});

	it('returns falsy non-function values unchanged', () => {
		expect(mount(0).value).toBe(0);
		expect(mount('').value).toBe('');
		expect(mount(null).value).toBe(null);
		expect(mount(undefined).value).toBe(undefined);
		expect(mount(false).value).toBe(false);
	});

	it('returns the same object reference for object values', () => {
		const obj = { a: 1 };
		expect(mount(obj).value).toBe(obj);
		const arr = [1, 2];
		expect(mount(arr).value).toBe(arr);
	});

	it('invokes a function initial value and uses its result', () => {
		const init = vi.fn(() => 42);
		const api = mount(init);
		expect(api.value).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('calls a function initial value with undefined as argument', () => {
		const init = vi.fn(() => 'x');
		mount(init);
		expect(init.mock.calls[0]).toEqual([undefined]);
	});

	it('replaces state with a non-function value passed to the setter', async () => {
		const api = mount(1);
		api.setValue(2);
		await tick();
		expect(api.value).toBe(2);
	});

	it('invokes a function passed to the setter with the current state', async () => {
		const api = mount(10);
		const updater = vi.fn(prev => prev + 5);
		api.setValue(updater);
		await tick();
		expect(updater).toHaveBeenCalledWith(10);
		expect(api.value).toBe(15);
	});

	it('supports successive functional updates', async () => {
		const api = mount(1);
		api.setValue(prev => prev + 1);
		api.setValue(prev => prev * 10);
		await tick();
		expect(api.value).toBe(20);
	});

	it('allows setting falsy values via the setter', async () => {
		const api = mount(7);
		api.setValue(0);
		await tick();
		expect(api.value).toBe(0);

		api.setValue(null);
		await tick();
		expect(api.value).toBe(null);
	});

	it('stores the return value of a function updater even if it is undefined', async () => {
		const api = mount(3);
		api.setValue(() => undefined);
		await tick();
		expect(api.value).toBe(undefined);
	});
});
