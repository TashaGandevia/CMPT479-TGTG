import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props into a new object', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' }, 'k', undefined);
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
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 20, c: 30 });

		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, {}).key).toBe('orig');
		expect(cloneElement(vnode).key).toBe('orig');
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('uses ref from props for DOM element types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { a: 1 });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children as an array when multiple children are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passing an array as the single children argument keeps that array', () => {
		const vnode = makeVNode('div', {});
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('explicit undefined children overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('works with null props', () => {
		const vnode = makeVNode('span', { a: 1 }, 'k');
		const clone = cloneElement(vnode, null);

		expect(clone.props).toEqual({ a: 1 });
		expect(clone.key).toBe('k');
	});
});
