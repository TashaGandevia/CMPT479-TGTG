import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type of the original vnode', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');

		function Comp() {}
		const cvnode = makeVNode(Comp, {});
		expect(cloneElement(cvnode).type).toBe(Comp);
	});

	it('returns a new vnode with a copy of the props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('merges and overrides props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 20, c: 30 });
		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('works when props is undefined or null', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key if the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('falls back to the original ref if the new ref is falsy', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: null });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a regular prop for function component types', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		expect(cloneElement(vnode).props.children).toBe('orig');
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('orig');
	});

	it('keeps children passed in props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('sets a single child directly when exactly one child argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('keeps an array child argument as is when only one child argument is passed', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);

		const clone2 = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone2.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props when children arguments are given', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});
});
