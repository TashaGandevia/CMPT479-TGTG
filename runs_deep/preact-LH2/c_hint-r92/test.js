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

	it('passes the type of the original vnode to createVNode', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
	});

	it('copies props from the original vnode into a new object', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode);
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('does not mutate the original props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props is undefined or null', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('uses the key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when none is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to the original key when the given key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses the ref from props for non-function types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to the original ref when none is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('old');
	});

	it('sets a single child directly when one children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, undefined);
		expect(result.props.children).toBeUndefined();
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('passes null as the original vnode argument', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode);
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('returns the value returned by createVNode', () => {
		const sentinel = { sentinel: true };
		createVNode.mockReturnValueOnce(sentinel);
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		expect(cloneElement(vnode)).toBe(sentinel);
	});
});
