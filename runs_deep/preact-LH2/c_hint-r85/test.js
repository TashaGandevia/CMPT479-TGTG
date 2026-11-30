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

	it('copies the props of the original vnode without mutating it', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.key).toBe('k');
		expect(result.ref).toBe(null);
		expect(result.original).toBe(null);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'span', props: { x: 1 } };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ x: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the vnode ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('does not treat ref as a ref for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: function Comp() {}, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'b' };
		const result = cloneElement(vnode, null, child);
		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed as third argument', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit children arguments override children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('passes null as the original argument to createVNode', () => {
		const vnode = { type: 'div', props: {}, key: 'k', ref: null };
		cloneElement(vnode, { a: 1 });
		const args = createVNode.mock.calls[0];
		expect(args).toHaveLength(5);
		expect(args[0]).toBe('div');
		expect(args[4]).toBe(null);
	});
});
