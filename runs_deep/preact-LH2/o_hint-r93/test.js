import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('copies type, props, key and ref from the original vnode', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { a: 1, b: 'two' }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, { a: 2, c: 3 });

		expect(vnode.props).toEqual({ a: 1 });
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 20, c: 30 });

		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('old');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('uses ref from props for DOM element types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('keeps original ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { a: 1 });

		expect(clone.ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
		expect(clone.type).toBe(Comp);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { a: 1 });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one child argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = { type: 'b', props: {} };
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as is when a single argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
		expect(clone.props).toHaveProperty('children');
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('works with undefined or null props', () => {
		const vnode = makeVNode('p', { a: 1 }, 'k');
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('returns a fresh vnode object each call', () => {
		const vnode = makeVNode('div', { a: 1 });
		const c1 = cloneElement(vnode);
		const c2 = cloneElement(vnode);

		expect(c1).not.toBe(c2);
		expect(c1.props).not.toBe(c2.props);
	});
});
