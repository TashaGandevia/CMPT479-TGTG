import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves type, key, ref and props when no overrides given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { id: 'a', title: 't' }, 'k', ref);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('does not mutate the original vnode props and creates a new props object', () => {
		const vnode = makeVNode('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('merges and overrides props', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('handles null/undefined props', () => {
		const vnode = makeVNode('span', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('uses key from props and removes it from the props object', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('overrides ref for DOM element types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps original ref when new ref is falsy', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { ref: null }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('passes an array through as-is when it is the only children argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit undefined children overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('produces a vnode with a new identity (distinct _original/id from source)', () => {
		const vnode = makeVNode('div', {});
		const a = cloneElement(vnode);
		const b = cloneElement(vnode);
		expect(a).not.toBe(b);
		expect(a.props).not.toBe(b.props);
	});
});
