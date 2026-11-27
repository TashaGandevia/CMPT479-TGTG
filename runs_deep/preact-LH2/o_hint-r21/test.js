import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves type and copies props into a new vnode', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 20, c: 30 });
		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('works with null or undefined props', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key when none is given', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { a: 1 }).key).toBe('orig');
	});

	it('overrides the key and does not put it into props', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, null, ref);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref in props as a ref for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('leaves children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
	});

	it('sets a single child as-is when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('passes an array child through unchanged for a single children argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('explicit undefined children argument clears children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('invokes options.vnode hook path without error for plain clones', () => {
		const vnode = makeVNode('p', { x: 1 }, 'k');
		const spy = vi.fn(cloneElement);
		const clone = spy(vnode, { y: 2 });
		expect(clone.props).toEqual({ x: 1, y: 2 });
		expect(clone.key).toBe('k');
	});
});
