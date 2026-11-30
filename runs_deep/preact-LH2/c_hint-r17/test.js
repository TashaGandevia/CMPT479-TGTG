import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => {
	return {
		createVNode: vi.fn((type, props, key, ref, original) => ({
			type,
			props,
			key,
			ref,
			original
		}))
	};
});

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with type, props, key, ref and null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[1]).toEqual({ a: 1 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe('r');
		expect(args[4]).toBe(null);
		expect(result.type).toBe('div');
	});

	it('copies vnode props into a new object', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		cloneElement(vnode);
		const passed = createVNode.mock.calls[0][1];
		expect(passed).not.toBe(vnode.props);
		expect(passed).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		cloneElement(vnode, { b: 3, c: 4 });
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('does not mutate original vnode props or the given props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		const props = { b: 2, key: 'x' };
		cloneElement(vnode, props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(props).toEqual({ b: 2, key: 'x' });
	});

	it('handles undefined props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k' };
		cloneElement(vnode, undefined);
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1 });
		expect(createVNode.mock.calls[0][2]).toBe('k');
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 'new' });
		const args = createVNode.mock.calls[0];
		expect(args[2]).toBe('new');
		expect(args[1]).not.toHaveProperty('key');
	});

	it('falls back to vnode key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('falls back to vnode key when given key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[3]).toBe(newRef);
		expect(args[1]).not.toHaveProperty('ref');
	});

	it('keeps vnode ref when no ref is provided', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][3]).toBe('oldRef');
	});

	it('treats ref as a regular prop for function component types', () => {
		function Comp() {}
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: 'newRef' });
		const args = createVNode.mock.calls[0];
		expect(args[1].ref).toBe('newRef');
		expect(args[3]).toBe('oldRef');
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('hello');
	});

	it('sets a single child as is', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, null, 'new');
		expect(createVNode.mock.calls[0][1].children).toBe('new');
	});

	it('sets an array child as is when only one child argument is given', () => {
		const vnode = { type: 'div', props: {} };
		const kids = ['a', 'b'];
		cloneElement(vnode, null, kids);
		expect(createVNode.mock.calls[0][1].children).toBe(kids);
	});

	it('collects multiple children into an array', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, null, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props when children arguments are passed', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(createVNode.mock.calls[0][1].children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, { children: 'fromProps' });
		expect(createVNode.mock.calls[0][1].children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, null, undefined);
		expect(createVNode.mock.calls[0][1]).toHaveProperty('children', undefined);
	});

	it('returns the result of createVNode', () => {
		const sentinel = { sentinel: true };
		createVNode.mockReturnValueOnce(sentinel);
		expect(cloneElement({ type: 'div', props: {} })).toBe(sentinel);
	});
});
