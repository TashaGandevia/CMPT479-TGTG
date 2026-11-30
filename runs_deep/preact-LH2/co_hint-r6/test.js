import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with the vnode type and a null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[4]).toBeNull();
	});

	it('copies the original props without mutating the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { c: 3 });
		expect(result.props).toEqual({ a: 1, b: 2, c: 3 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides existing props with new props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 10 });
		expect(result.props).toEqual({ a: 10, b: 2 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		const r = cloneElement(vnode, undefined);
		expect(r.key).toBe('k');
		expect(r.ref).toBe('r');
	});

	it('takes key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new', x: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ x: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the vnode key when no key is provided', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { x: 1 }).key).toBe('old');
	});

	it('falls back to the vnode key when provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('takes ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the vnode ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('does not treat ref as a ref for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('preserves original children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'hello' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child as given when exactly one child argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, {}, 'new').props.children).toBe('new');
		const arr = ['a', 'b'];
		expect(cloneElement(vnode, {}, arr).props.children).toBe(arr);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
		expect(Array.isArray(result.props.children)).toBe(true);
	});

	it('wraps two children in an array', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		expect(cloneElement(vnode, {}, 'a', 'b').props.children).toEqual([
			'a',
			'b'
		]);
	});

	it('overrides children from props with the children argument', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props.children).toBeUndefined();
		expect('children' in result.props).toBe(true);
	});

	it('returns the result of createVNode', () => {
		const vnode = { type: 'span', props: {}, key: 'k', ref: null };
		const result = cloneElement(vnode, {});
		expect(result).toBe(createVNode.mock.results[0].value);
	});
});
