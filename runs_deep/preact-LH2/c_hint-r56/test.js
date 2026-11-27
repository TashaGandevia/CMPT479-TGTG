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

	it('copies props from the original vnode and passes type through', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBeNull();
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for DOM element types', () => {
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: 'old' };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps vnode.ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: 'old' };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe('old');
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { x: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child when three arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'child');
		expect(result.props.children).toBe('child');
	});

	it('sets children to undefined when explicit undefined third argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children', undefined);
	});

	it('sets an array of children when more than three arguments are given', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'span', props: { a: 1 } };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ a: 1 });
	});

	it('calls createVNode with the expected arguments', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref: 'r' };
		cloneElement(vnode, { b: 2 });
		expect(createVNode).toHaveBeenCalledWith(
			'p',
			{ a: 1, b: 2 },
			'k',
			'r',
			null
		);
	});
});
