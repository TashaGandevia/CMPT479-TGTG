import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import options from '../src/options.js';
import * as optionsModule from '../src/options.js';

const opts = options && options.vnode !== undefined ? options : optionsModule.options || options;

describe('cloneElement', () => {
	const originalVnodeHook = opts && opts.vnode;

	afterEach(() => {
		if (opts) opts.vnode = originalVnodeHook;
	});

	function makeVNode(overrides) {
		return Object.assign(
			{
				type: 'div',
				props: { a: 1, b: 2 },
				key: 'orig-key',
				ref: null
			},
			overrides
		);
	}

	it('returns a new vnode object with the same type', () => {
		const vnode = makeVNode();
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
	});

	it('copies the props of the original vnode without mutating them', () => {
		const vnode = makeVNode();
		const clone = cloneElement(vnode);
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('merges and overrides props', () => {
		const vnode = makeVNode();
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode();
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1, b: 2 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1, b: 2 });
	});

	it('keeps the original key when none is given', () => {
		expect(cloneElement(makeVNode()).key).toBe('orig-key');
	});

	it('overrides the key and does not put it in props', () => {
		const clone = cloneElement(makeVNode(), { key: 'new-key' });
		expect(clone.key).toBe('new-key');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const clone = cloneElement(makeVNode(), { key: 0 });
		expect(clone.key).toBe('orig-key');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		expect(cloneElement(makeVNode({ ref })).ref).toBe(ref);
	});

	it('overrides the ref for non-function types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const clone = cloneElement(makeVNode({ ref: oldRef }), { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const clone = cloneElement(makeVNode({ type: Comp, ref: oldRef }), {
			ref: newRef
		});
		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode({ props: { children: 'hello', a: 1 } });
		const clone = cloneElement(vnode, { a: 2 });
		expect(clone.props.children).toBe('hello');
		expect(clone.props.a).toBe(2);
	});

	it('sets a single children argument as-is', () => {
		const vnode = makeVNode({ props: { children: 'old' } });
		const child = { type: 'span' };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const clone = cloneElement(makeVNode(), null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('does not wrap an array passed as a single children argument', () => {
		const arr = ['x', 'y'];
		const clone = cloneElement(makeVNode(), null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('overrides children from props when children are passed explicitly', () => {
		const clone = cloneElement(makeVNode(), { children: 'fromProps' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('uses children from props when no explicit children are passed', () => {
		const clone = cloneElement(makeVNode(), { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('explicit undefined children overrides existing children', () => {
		const vnode = makeVNode({ props: { children: 'old' } });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('invokes the options.vnode hook with the cloned vnode', () => {
		const hook = vi.fn();
		opts.vnode = hook;
		const clone = cloneElement(makeVNode(), { c: 3 });
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});
});
