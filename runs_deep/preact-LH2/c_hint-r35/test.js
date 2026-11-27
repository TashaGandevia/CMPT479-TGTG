import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	})),
	createElement: vi.fn(),
	Fragment: vi.fn(),
	createRef: vi.fn(),
	isValidElement: vi.fn()
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import { NULL } from '../src/constants.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies the props of the original vnode without mutating them', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('passes NULL as the original argument', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {});
		expect(result.original).toBe(NULL);
		expect(createVNode.mock.calls[0][4]).toBe(NULL);
	});

	it('works when props is undefined', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: 'a', ref: 'r' };
		const result = cloneElement(vnode);
		expect(result.props).toEqual({ x: 1 });
		expect(result.key).toBe('a');
		expect(result.ref).toBe('r');
	});

	it('uses key from props and does not put it in the props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when no key is given or key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the vnode ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = {
			type: function Comp() {},
			props: {},
			key: null,
			ref: oldRef
		};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('leaves children untouched when only two arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		const result = cloneElement(vnode, {}, child);
		expect(result.props.children).toBe(child);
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
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children passed in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('forwards arguments to createVNode in the right order', () => {
		const vnode = { type: 'p', props: { q: 1 }, key: 'k1', ref: 'r1' };
		cloneElement(vnode, { key: 'k2', ref: 'r2' });
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('p');
		expect(props).toEqual({ q: 1 });
		expect(key).toBe('k2');
		expect(ref).toBe('r2');
		expect(original).toBe(NULL);
	});
});
