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

	it('copies the props of the original vnode into a new object', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.type).toBe('div');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		cloneElement(vnode, { a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('keeps original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'orig', ref };
		const result = cloneElement(vnode, { x: 1 });
		expect(result.key).toBe('orig');
		expect(result.ref).toBe(ref);
	});

	it('uses key from props and does not place it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('orig');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('treats ref as a normal prop when vnode type is a function', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: function Comp() {}, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('old');
	});

	it('sets a single child when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('keeps an array passed as a single child as-is', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const arr = ['a', 'b'];
		const result = cloneElement(vnode, {}, arr);
		expect(result.props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides a children prop in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('uses the children prop when no children arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('handles undefined/null props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('calls createVNode with type, props, key, ref and null original', () => {
		const ref = () => {};
		const vnode = { type: 'span', props: { a: 1 }, key: 'k', ref };
		const result = cloneElement(vnode, { b: 2 });
		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('span');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBeNull();
		expect(result.original).toBeNull();
	});
});
