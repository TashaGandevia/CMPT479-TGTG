import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';
import { NULL } from '../src/constants';

vi.mock('../src/create-element', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with type, copied props, key, ref and NULL', () => {
		const vnode = {
			type: 'div',
			props: { a: 1 },
			key: 'k',
			ref: 'r'
		};
		const result = cloneElement(vnode, undefined);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(createVNode).toHaveBeenCalledWith(
			'div',
			{ a: 1 },
			'k',
			'r',
			NULL
		);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBe(NULL);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, b: 3 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, b: 3 });
	});

	it('merges and overrides props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 20, c: 30 });
		expect(result.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('handles null/undefined props argument', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 1 };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
	});

	it('handles vnode with no props', () => {
		const vnode = { type: 'span' };
		const result = cloneElement(vnode, { x: 1 });
		expect(result.props).toEqual({ x: 1 });
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to vnode.key when provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to vnode.ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, null, 'new');
		expect(result.props.children).toBe('new');
	});

	it('passes through an array child as-is when only one child argument', () => {
		const vnode = { type: 'div', props: {} };
		const arr = ['a', 'b'];
		const result = cloneElement(vnode, null, arr);
		expect(result.props.children).toBe(arr);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('explicit undefined children overrides existing children', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props.children).toBeUndefined();
		expect(result.props).toHaveProperty('children');
	});

	it('returns what createVNode returns', () => {
		const sentinel = { sentinel: true };
		createVNode.mockReturnValueOnce(sentinel);
		expect(cloneElement({ type: 'div', props: {} }, {})).toBe(sentinel);
	});
});
