import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('preserves type and copies props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('does not put key or ref into props', () => {
		const vnode = createElement('div', null);
		const ref = () => {};
		const clone = cloneElement(vnode, { key: 'k', ref });

		expect(clone.props).not.toHaveProperty('key');
		expect(clone.props).not.toHaveProperty('ref');
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'orig', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('orig');
		expect(clone.ref).toBe(ref);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('overrides key and ref of the original vnode', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { key: 'orig', ref: oldRef });
		const clone = cloneElement(vnode, { key: 'new', ref: newRef });

		expect(clone.key).toBe('new');
		expect(clone.ref).toBe(newRef);
	});

	it('ignores a new ref when the vnode type is a function', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1 });
		const newRef = () => {};
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(vnode.ref);
		expect(clone.ref).not.toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
		expect(clone.props.a).toBe(1);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');

		expect(clone.props.children).toBe('world');
		expect(vnode.props.children).toBe('hello');
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children argument', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('handles undefined props', () => {
		const vnode = createElement('span', { id: 'q' });
		const clone = cloneElement(vnode, undefined);

		expect(clone.props).toEqual({ id: 'q' });
	});

	it('creates a new vnode with a fresh internal identity and calls options.vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;

		const clone = cloneElement(vnode, { id: 'b' });

		expect(clone._original).not.toBe(vnode._original);
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});
});
