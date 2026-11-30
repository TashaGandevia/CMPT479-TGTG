import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { options } from '../src/index.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	const originalHook = options.vnode;

	afterEach(() => {
		options.vnode = originalHook;
	});

	it('copies props from the original vnode and preserves type', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});

	it('returns a new vnode and new props object without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, { a: 2, c: 3 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'k1');
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'k1');
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('overrides ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('old');
	});

	it('sets a single child when exactly one children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('handles undefined props argument', () => {
		const vnode = makeVNode('span', { x: 1 });
		const clone = cloneElement(vnode, undefined);
		expect(clone.props).toEqual({ x: 1 });
	});

	it('invokes options.vnode hook with the new vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('allows options.vnode hook to modify the cloned vnode', () => {
		options.vnode = v => {
			v.props.hooked = true;
		};
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(clone.props.hooked).toBe(true);
		expect(vnode.props.hooked).toBeUndefined();
	});
});
