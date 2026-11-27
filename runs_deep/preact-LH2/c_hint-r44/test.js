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

	it('returns the result of createVNode', () => {
		const vnode = { type: 'div', props: {}, key: 'k', ref: null };
		const result = cloneElement(vnode, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result).toBe(createVNode.mock.results[0].value);
	});

	it('passes type, copied props, key, ref and null original', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 'k1', ref: 'r1' };
		cloneElement(vnode, { b: 2 });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('span');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k1');
		expect(args[3]).toBe('r1');
		expect(args[4]).toBeNull();
	});

	it('does not mutate the original vnode props or the passed props', () => {
		const vnodeProps = { a: 1 };
		const vnode = { type: 'div', props: vnodeProps, key: null, ref: null };
		const newProps = { b: 2 };
		cloneElement(vnode, newProps);
		expect(vnodeProps).toEqual({ a: 1 });
		expect(newProps).toEqual({ b: 2 });
		expect(createVNode.mock.calls[0][1]).not.toBe(vnodeProps);
	});

	it('overrides existing props with new ones', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		cloneElement(vnode, { b: 3 });
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1, b: 3 });
	});

	it('handles undefined props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'x', ref: null };
		cloneElement(vnode);
		const args = createVNode.mock.calls[0];
		expect(args[1]).toEqual({ a: 1 });
		expect(args[2]).toBe('x');
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 'new' });
		const args = createVNode.mock.calls[0];
		expect(args[2]).toBe('new');
		expect(args[1]).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[3]).toBe(newRef);
		expect(args[1]).not.toHaveProperty('ref');
	});

	it('keeps the vnode ref when no new ref is given', () => {
		const oldRef = {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][3]).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const newRef = {};
		const oldRef = {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe(Comp);
		expect(args[1].ref).toBe(newRef);
		expect(args[3]).toBe(oldRef);
	});

	it('does not touch children when only two arguments are given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('orig');
	});

	it('sets a single child directly when three arguments are given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		cloneElement(vnode, null, child);
		expect(createVNode.mock.calls[0][1].children).toBe(child);
	});

	it('sets children to undefined when explicitly passed as third argument', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		cloneElement(vnode, null, undefined);
		const props = createVNode.mock.calls[0][1];
		expect(props).toHaveProperty('children');
		expect(props.children).toBeUndefined();
	});

	it('sets an array of children when more than three arguments are given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, null, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('children arguments override children passed in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, { children: 'fromProps' }, 'x');
		expect(createVNode.mock.calls[0][1].children).toBe('x');
	});

	it('keeps children from props when no children arguments are given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, { children: 'fromProps' });
		expect(createVNode.mock.calls[0][1].children).toBe('fromProps');
	});
});
