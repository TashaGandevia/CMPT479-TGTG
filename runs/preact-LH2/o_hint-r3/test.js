import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props into a new object', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone).not.toBe(vnode);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 20, c: 30 });
		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'orig-key', ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('orig-key');
		expect(clone.ref).toBe(ref);
	});

	it('uses the key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'orig-key');
		const clone = cloneElement(vnode, { key: 'new-key' });
		expect(clone.key).toBe('new-key');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig-key');
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig-key');
	});

	it('uses the ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('leaves existing props.children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('wraps two children in an array', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, {}, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('does not wrap an array child passed as the single children argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('overrides props.children with an explicitly passed undefined child', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');
		expect(clone.props.children).toBe('from-arg');
	});

	it('works with undefined props', () => {
		const vnode = makeVNode('span', { a: 1 }, 'k');
		const clone = cloneElement(vnode, undefined);
		expect(clone.props).toEqual({ a: 1 });
		expect(clone.key).toBe('k');
	});
});
