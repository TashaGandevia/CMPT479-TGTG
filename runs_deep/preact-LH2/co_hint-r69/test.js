import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('copies props from the original vnode without mutating it', () => {
		const vnode = createElement('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});

	it('overrides and adds props without changing the original', () => {
		const vnode = createElement('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });

		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(3);
		expect(clone.props.c).toBe(4);
		expect(vnode.props.b).toBe(2);
		expect(vnode.props.c).toBeUndefined();
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { a: 1 });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('overrides ref for DOM element vnodes and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('does not treat ref as a ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { a: 1 });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');

		expect(clone.props.children).toBe('world');
	});

	it('overrides children with undefined when explicitly passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('handles undefined props', () => {
		const vnode = createElement('span', { x: 1 });
		const clone = cloneElement(vnode, undefined);

		expect(clone.props.x).toBe(1);
		expect(clone.type).toBe('span');
	});

	it('creates a new vnode with a new original id and calls options.vnode', () => {
		const vnode = createElement('div', { a: 1 });
		const hook = vi.fn();
		options.vnode = hook;

		const clone = cloneElement(vnode, { a: 2 });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
		expect(clone._original).not.toBe(vnode._original);
	});
});
