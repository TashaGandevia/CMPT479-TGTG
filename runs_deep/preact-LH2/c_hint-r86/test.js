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

	it('calls createVNode with the type of the original vnode and null as original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		cloneElement(vnode, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[4]).toBeNull();
	});

	it('copies the original props into a new object without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { c: 3 });
		expect(result.props).toEqual({ a: 1, b: 2, c: 3 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides existing props with the new ones', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 'new' });
		expect(result.props).toEqual({ a: 'new', b: 2 });
	});

	it('handles undefined and null props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode).key).toBe('k');
		expect(cloneElement(vnode).ref).toBe('r');
	});

	it('uses the key from props and does not copy it to props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new', x: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ x: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the vnode key when no key (or a falsy key) is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses the ref from props for non-function types and does not copy it to props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the vnode ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
		expect(result.type).toBe(Comp);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('orig');
	});

	it('sets a single child directly when exactly one child argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const child = { type: 'span' };
		expect(cloneElement(vnode, {}, child).props.children).toBe(child);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children arguments', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'x');
		expect(result.props.children).toBe('x');
	});

	it('sets children to undefined when an explicit undefined child is passed', () => {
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

	it('passes normalized props, key and ref to createVNode', () => {
		const ref = () => {};
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref: null };
		cloneElement(vnode, { b: 2, ref });
		expect(createVNode).toHaveBeenCalledWith('p', { a: 1, b: 2 }, 'k', ref, null);
	});
});
