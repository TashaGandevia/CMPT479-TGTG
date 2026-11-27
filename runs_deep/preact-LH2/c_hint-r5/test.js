import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', async importOriginal => {
	const actual = await importOriginal();
	return {
		...actual,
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

	it('calls createVNode with the type of the original vnode and a null original', () => {
		const vnode = { type: 'div', props: { id: 'a' }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.original).toBeNull();
	});

	it('copies the original props into a new object', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' } };
		const result = cloneElement(vnode);
		expect(result.props).toEqual({ id: 'a', title: 't' });
		expect(result.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' } };
		const result = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(result.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'orig', ref };
		const result = cloneElement(vnode, { id: 'x' });
		expect(result.key).toBe('orig');
		expect(result.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'orig' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig' };
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('orig');
	});

	it('uses ref from props for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('treats ref as a regular prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: function Comp() {}, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { id: 1 });
		expect(result.props.children).toBe('old');
	});

	it('sets a single children argument directly', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children argument', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props.children).toBeUndefined();
		expect(result.props).toHaveProperty('children');
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 'k' };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('k');
	});

	it('passes arguments to createVNode in the right order', () => {
		const ref = () => {};
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref };
		cloneElement(vnode, { b: 2 });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('p');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBeNull();
	});
});
