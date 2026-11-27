import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('copies type and props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual(vnode.props);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('works when props is undefined or null', () => {
		const vnode = createElement('span', { id: 'x' });
		expect(cloneElement(vnode, undefined).props.id).toBe('x');
		expect(cloneElement(vnode, null).props.id).toBe('x');
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		expect(cloneElement(vnode, {}).key).toBe('k1');
	});

	it('overrides the key and does not put it into props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref as a ref for component (function type) vnodes', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: 'myRef' });

		expect(clone.ref).toBe(vnode.ref);
		expect(clone.props.ref).toBe('myRef');
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'z' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const child = createElement('b', null);
		const clone = cloneElement(vnode, {}, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets an array of children when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array through as-is when given as the single child', () => {
		const vnode = createElement('div');
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, {}, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('explicit undefined children overrides existing children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides props.children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('creates a fresh vnode that triggers options.vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;

		const clone = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('produces a vnode with a different identity than the original', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode);

		expect(clone._original).not.toBe(vnode._original);
	});

	it('resets internal children and dom of the clone', () => {
		const vnode = createElement('div', null, 'x');
		vnode._children = [{}];
		vnode._dom = {};
		const clone = cloneElement(vnode);

		expect(clone._children).toBeNull();
		expect(clone._dom).toBeNull();
	});
});
