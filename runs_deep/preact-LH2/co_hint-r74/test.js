import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('copies type, props, key and ref from the original vnode when no overrides are given', () => {
		const ref = {};
		const vnode = makeVNode('div', { a: 1, b: 2 }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for DOM element types and does not put it in props', () => {
		const oldRef = {};
		const newRef = {};
		const vnode = makeVNode('div', { a: 1 }, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no new ref is provided', () => {
		const oldRef = {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { x: 1 }).ref).toBe(oldRef);
	});

	it('does not treat ref as a ref for function component types (copied to props instead)', () => {
		const Comp = () => null;
		const oldRef = {};
		const newRef = {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.type).toBe(Comp);
	});

	it('does not set children when only two arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {});
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child as-is when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const child = { type: 'span' };
		const clone = cloneElement(vnode, {}, child);
		expect(clone.props.children).toBe(child);
	});

	it('overrides children with undefined when third argument is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array of children through as-is when given as the third argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('handles null/undefined props argument', () => {
		const vnode = makeVNode('div', { a: 1 }, 'k');
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).key).toBe('k');
	});
});
