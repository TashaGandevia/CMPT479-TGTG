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

	it('copies props of the original vnode without mutating it', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);

		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('passes type, key and ref from the original vnode and null as original', () => {
		const ref = () => {};
		const vnode = { type: 'span', props: {}, key: 'orig', ref };
		cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('span');
		expect(args[2]).toBe('orig');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBe(null);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('extracts key from props and does not leave it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new', x: 1 });

		expect(result.key).toBe('new');
		expect(result.props).toEqual({ x: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('extracts ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const oldRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe(oldRef);
	});

	it('does not touch children when only two arguments are given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('orig');
	});

	it('sets a single child as-is when given three arguments', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		const result = cloneElement(vnode, {}, child);

		expect(result.props.children).toBe(child);
	});

	it('sets children property to undefined if third argument is explicitly undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);

		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children passed in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');

		expect(result.props.children).toBe('arg');
	});

	it('handles undefined/null props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('returns the value produced by createVNode', () => {
		const sentinel = { sentinel: true };
		createVNode.mockReturnValueOnce(sentinel);
		const vnode = { type: 'div', props: {}, key: null, ref: null };

		expect(cloneElement(vnode)).toBe(sentinel);
	});
});
