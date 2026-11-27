import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import options from '../src/options.js';

function make(type, props, key, ref) {
	return createVNode(type, props, key, ref, undefined);
}

describe('cloneElement', () => {
	it('copies type, props, key and ref from the original vnode', () => {
		const ref = () => {};
		const vnode = make('div', { id: 'a', title: 't' }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('returns a new vnode and new props object without mutating the original', () => {
		const vnode = make('div', { id: 'a' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = make('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props argument is null or undefined', () => {
		const vnode = make('span', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = make('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('keeps original key when no key is given, or when key is falsy', () => {
		const vnode = make('div', {}, 'old');
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = make('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps original ref for host elements when no ref is passed', () => {
		const oldRef = () => {};
		const vnode = make('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = make(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = make('div', { children: 'hello' });
		const clone = cloneElement(vnode, { id: 'a' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = make('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets an array of children when more than one is passed', () => {
		const vnode = make('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to an array with two children', () => {
		const vnode = make('div', {});
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('passes an array child through as-is when single child argument', () => {
		const vnode = make('div', {});
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const vnode = make('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = make('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is passed', () => {
		const vnode = make('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('preserves component type', () => {
		const Comp = () => null;
		const clone = cloneElement(make(Comp, { a: 1 }), { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});

	it('invokes options.vnode for the cloned vnode', () => {
		const prev = options.vnode;
		const spy = vi.fn();
		options.vnode = spy;
		try {
			const vnode = make('div', {});
			spy.mockClear();
			const clone = cloneElement(vnode, { id: 'z' });
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenCalledWith(clone);
		} finally {
			options.vnode = prev;
		}
	});
});
