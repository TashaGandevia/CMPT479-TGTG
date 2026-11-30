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

	it('copies the original props into a new object without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);

		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('passes null as the original argument to createVNode', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'orig', ref };
		const result = cloneElement(vnode, { a: 1 });

		expect(result.key).toBe('orig');
		expect(result.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'orig' };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig' };
		const result = cloneElement(vnode, { key: 0 });

		expect(result.key).toBe('orig');
	});

	it('uses ref from props for DOM (non-function) types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: function Comp() {}, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('preserves original children when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { a: 1 });

		expect(result.props.children).toBe('old');
	});

	it('sets a single child when exactly one children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const child = { type: 'span' };
		const result = cloneElement(vnode, null, child);

		expect(result.props.children).toBe(child);
	});

	it('sets children to an array when multiple children are given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
		expect(Array.isArray(result.props.children)).toBe(true);
	});

	it('overrides children from props with the children argument', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');

		expect(result.props.children).toBe('explicit');
	});

	it('uses children from props when no children arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { children: 'fromProps' });

		expect(result.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, null, undefined);

		expect(result.props.children).toBeUndefined();
		expect('children' in result.props).toBe(true);
	});

	it('handles null or undefined props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k' };

		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).key).toBe('k');
	});
});
