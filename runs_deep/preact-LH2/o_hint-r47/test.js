import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props', () => {
		const vnode = makeVNode('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
	});

	it('returns a new vnode and a new props object without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props is null or undefined', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not put it into props', () => {
		const vnode = makeVNode('div', { id: 'x' }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('overrides the ref for DOM element types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const child = makeVNode('b', {});
		const clone = cloneElement(vnode, {}, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when given as a single argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('overrides children with undefined when explicitly passed as third argument', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
