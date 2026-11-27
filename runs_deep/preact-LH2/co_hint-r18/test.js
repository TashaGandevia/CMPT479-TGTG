import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element', () => ({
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
import { createVNode } from '../src/create-element';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies the props of the original vnode and passes type through', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.key).toBe('k');
		expect(result.ref).toBe(null);
		expect(result.original).toBe(null);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles null/undefined props argument', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new', x: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ x: 1 });
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).toEqual({});
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child directly when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'span' };
		expect(cloneElement(vnode, null, child).props.children).toBe(child);
	});

	it('sets children to undefined when three arguments are passed with undefined children', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('always passes null as the original argument to createVNode', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][4]).toBe(null);
	});
});
