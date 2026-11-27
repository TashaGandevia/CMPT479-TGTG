import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('passes the type through and calls createVNode once', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		const result = cloneElement(vnode, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.original).toBeNull();
	});

	it('copies the original props into a new object without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { c: 3 });
		expect(result.props).toEqual({ a: 1, b: 2, c: 3 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides existing props with new ones', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { a: 'x' });
		expect(result.props).toEqual({ a: 'x', b: 2 });
	});

	it('works when props is undefined or null', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k' };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode).key).toBe('k');
	});

	it('uses the key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to vnode.key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses the ref from props for DOM element types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to vnode.ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('does not treat ref as a ref for function component types (kept as a prop)', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'span' };
		const result = cloneElement(vnode, {}, child);
		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when undefined is explicitly passed as the third argument', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('passes key, ref and props to createVNode in the right order', () => {
		const ref = () => {};
		const vnode = { type: 'p', props: { a: 1 }, key: 'k0', ref: null };
		cloneElement(vnode, { key: 'k1', ref, b: 2 });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('p');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k1');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBeNull();
	});
});
