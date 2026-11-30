import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves type and copies props from the original vnode', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
	});

	it('returns a new vnode with a new props object and does not mutate the original', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, { a: 2, c: 3 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('handles null/undefined props', () => {
		const vnode = makeVNode('span', { x: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ x: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 'new', a: 1 });
		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('old');
	});

	it('overrides ref for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = makeVNode('span', {});
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array through as-is when given as the single children argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
