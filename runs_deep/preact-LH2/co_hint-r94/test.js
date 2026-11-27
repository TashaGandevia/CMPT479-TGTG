import { describe, it, expect, vi } from 'vitest';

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

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies the original props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, 'k', null);
		const result = cloneElement(vnode);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('passes null as the original argument to createVNode', () => {
		cloneElement(makeVNode('div', {}));
		const call = createVNode.mock.calls[createVNode.mock.calls.length - 1];
		expect(call[4]).toBeNull();
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const result = cloneElement(vnode, { b: 20, c: 30 });
		expect(result.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('handles null props', () => {
		const vnode = makeVNode('div', { a: 1 });
		const result = cloneElement(vnode, null);
		expect(result.props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = {};
		const vnode = makeVNode('div', {}, 'orig', ref);
		const result = cloneElement(vnode, { x: 1 });
		expect(result.key).toBe('orig');
		expect(result.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('orig');
	});

	it('uses ref from props for DOM element types and not in props', () => {
		const oldRef = {};
		const newRef = {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('does not treat ref as a ref for function component types', () => {
		const oldRef = {};
		const newRef = {};
		function Comp() {}
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('old');
	});

	it('sets a single child when exactly one child argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined if undefined is explicitly passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props.children).toBeUndefined();
		expect(result.props).toHaveProperty('children');
	});

	it('sets children as an array when multiple children are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when a single child is given', () => {
		const vnode = makeVNode('div', {});
		const kids = ['x', 'y'];
		const result = cloneElement(vnode, {}, kids);
		expect(result.props.children).toBe(kids);
	});

	it('children argument overrides children in props', () => {
		const vnode = makeVNode('div', {});
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
