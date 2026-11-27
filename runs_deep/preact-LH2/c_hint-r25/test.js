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

	it('calls createVNode with the type of the original vnode and a null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[4]).toBe(null);
		expect(result.type).toBe('div');
	});

	it('copies the original props into a new object', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode);

		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'orig', ref };
		const result = cloneElement(vnode, { a: 1 });

		expect(result.key).toBe('orig');
		expect(result.ref).toBe(ref);
	});

	it('uses the key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const result = cloneElement(vnode, { key: 0 });

		expect(result.key).toBe('orig');
	});

	it('uses the ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('treats ref as a regular prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only vnode and props are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { a: 1 });

		expect(result.props.children).toBe('old');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, 'new');

		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);

		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');

		expect(result.props.children).toBe('arg');
	});

	it('works with null props', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: 'k', ref: null };
		const result = cloneElement(vnode, null);

		expect(result.props).toEqual({ x: 1 });
		expect(result.key).toBe('k');
	});
});
