import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props into a new object', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('works when props is null or undefined', () => {
		const vnode = makeVNode('span', { x: 1 }, undefined, undefined);
		expect(cloneElement(vnode, null).props).toEqual({ x: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { a: 1 });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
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
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, { a: 1 });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const child = { type: 'span' };
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when undefined is explicitly passed as the third argument', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children arguments take precedence over children in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});
});
