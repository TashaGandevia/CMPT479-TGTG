import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves type and copies props into a new props object', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('keeps the original key when none is supplied', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { a: 1 }).key).toBe('orig');
	});

	it('overrides the key from props and does not put key into props', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to original key when the supplied key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
	});

	it('keeps the original ref when none is supplied', () => {
		const ref = vi.fn();
		const vnode = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and keeps it out of props', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		function Comp() {}
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
		expect(cloneElement(vnode).props.children).toBe('hello');
	});

	it('sets a single child as-is when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = { type: 'b', props: {} };
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('overrides children with undefined when third argument is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('creates an array even for exactly two children', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, {}, 'a', 'b');

		expect(Array.isArray(clone.props.children)).toBe(true);
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props override original children when no children argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});
});
