import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('copies type and props of the original vnode', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
	});

	it('returns a new vnode and new props object, without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, { a: 2, c: 3 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 20, c: 30 });
		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('handles undefined / null props', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = vi.fn();
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('takes key from props and does not leave it in props', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 'new', a: 1 });
		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('takes ref from props for non-function types and removes it from props', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef, a: 1 });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('keeps ref in props (and original ref) for function component types', () => {
		function Comp() {}
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('does not touch children when only vnode and props are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single children argument as-is', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const child = makeVNode('b', {});
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when children arg is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('children passed via props are used when no children args are given', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
