import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import options from '../src/options.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' }, undefined, undefined);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles null/undefined props', () => {
		const vnode = makeVNode('span', { a: 1 }, undefined, undefined);
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { x: 1 });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and does not put it into props', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('overrides ref for DOM element types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.type).toBe(Comp);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' }, undefined, undefined);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('orig');
	});

	it('uses a single child directly when three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' }, undefined, undefined);
		const child = { type: 'b' };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when the third argument is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'orig' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'orig' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit children argument overrides children in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('invokes options.vnode with the newly created vnode', () => {
		const original = options.vnode;
		const spy = vi.fn();
		options.vnode = spy;
		try {
			const vnode = makeVNode('div', { a: 1 }, undefined, undefined);
			const clone = cloneElement(vnode, { a: 2 });
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy.mock.calls[0][0]).toBe(clone);
			expect(clone.props.a).toBe(2);
		} finally {
			options.vnode = original;
		}
	});
});
