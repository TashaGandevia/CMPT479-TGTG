import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { options } from '../src/index.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('returns a new vnode with the same type and copied props', () => {
		const vnode = makeVNode('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		cloneElement(vnode, { id: 'z', extra: 1 });

		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: true });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: true });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'k1');
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'k1');
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('k1');
		expect('key' in clone.props).toBe(false);
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('for function (component) types, copies ref into props and keeps vnode ref', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('old');
	});

	it('sets a single children argument directly', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('passes an array child through unchanged for a single children argument', () => {
		const vnode = makeVNode('div', {});
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children arguments into an array', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overwrites children with undefined when explicitly passed as undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('handles undefined props argument', () => {
		const vnode = makeVNode('span', { a: 1 });
		const clone = cloneElement(vnode, undefined);

		expect(clone.props).toEqual({ a: 1 });
	});

	it('creates a vnode through createVNode, invoking options.vnode once', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = makeVNode('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('produces vnodes with distinct identity on repeated clones', () => {
		const vnode = makeVNode('div', {});
		const a = cloneElement(vnode);
		const b = cloneElement(vnode);

		expect(a).not.toBe(b);
	});
});
