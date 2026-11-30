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

	it('copies the props of the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('passes null as the original vnode argument', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		cloneElement(vnode);
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('uses the key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses the ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('for function component types, puts ref in props instead of using it as ref', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('handles null props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, null);
		expect(result.props).toEqual({ a: 1 });
	});

	it('does not touch children when only vnode and props are given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, 'child');
		expect(result.props.children).toBe('child');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when more than one child is passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('passes the type of the original vnode to createVNode', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: null };
		cloneElement(vnode);
		expect(createVNode.mock.calls[0][0]).toBe(Comp);
	});
});
