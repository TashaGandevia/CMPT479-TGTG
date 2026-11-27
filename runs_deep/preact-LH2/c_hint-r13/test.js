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
	it('copies the props of the original vnode', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const result = cloneElement(vnode);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles undefined props', () => {
		const vnode = makeVNode('span', { x: 1 });
		expect(() => cloneElement(vnode, undefined)).not.toThrow();
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
	});

	it('passes null as the originalVnode argument', () => {
		const vnode = makeVNode('div', {});
		cloneElement(vnode);
		const args = createVNode.mock.calls[createVNode.mock.calls.length - 1];
		expect(args[4]).toBeNull();
	});

	it('keeps the original key and ref when none are given', () => {
		const vnode = makeVNode('div', {}, 'k1', 'r1');
		const result = cloneElement(vnode, { a: 1 });
		expect(result.key).toBe('k1');
		expect(result.ref).toBe('r1');
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'old');
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the original key if the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = makeVNode('div', {}, null, 'oldRef');
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('newRef');
		expect('ref' in result.props).toBe(false);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const vnode = makeVNode(Comp, {}, null, 'oldRef');
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe('newRef');
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('calls createVNode with type, props, key and ref', () => {
		const vnode = makeVNode('p', { a: 1 }, 'k', 'r');
		cloneElement(vnode, { b: 2 });
		const args = createVNode.mock.calls[createVNode.mock.calls.length - 1];
		expect(args[0]).toBe('p');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe('r');
	});
});
