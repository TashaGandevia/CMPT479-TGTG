import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import options from '../src/options.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('copies the props of the original vnode into a new vnode', () => {
		const original = makeVNode('div', { a: 1, b: 'two' }, 'k', null);
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = makeVNode('div', { a: 1 }, undefined, undefined);
		cloneElement(original, { a: 2, c: 3 }, 'child');

		expect(original.props).toEqual({ a: 1 });
	});

	it('overrides and adds props from the props argument', () => {
		const original = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(original, { b: 20, c: 30 });

		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('preserves the original key and ref when none are supplied', () => {
		const ref = () => {};
		const original = makeVNode('div', {}, 'orig-key', ref);
		const clone = cloneElement(original, { foo: 'bar' });

		expect(clone.key).toBe('orig-key');
		expect(clone.ref).toBe(ref);
	});

	it('uses the key from props and does not put it in the props object', () => {
		const original = makeVNode('div', {}, 'orig-key', null);
		const clone = cloneElement(original, { key: 'new-key' });

		expect(clone.key).toBe('new-key');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the supplied key is falsy', () => {
		const original = makeVNode('div', {}, 'orig-key', null);
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('orig-key');
	});

	it('uses the ref from props for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function-component vnodes', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(original, { a: 1 });

		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to undefined when undefined is explicitly passed', () => {
		const original = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const original = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'from-props' }, 'arg');

		expect(clone.props.children).toBe('arg');
	});

	it('handles undefined/null props argument', () => {
		const original = makeVNode('div', { a: 1 }, 'k');

		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
	});

	it('creates the vnode through createVNode so options.vnode is invoked', () => {
		const prev = options.vnode;
		const spy = vi.fn();
		options.vnode = spy;
		try {
			const original = makeVNode('div', { a: 1 });
			const clone = cloneElement(original);
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenCalledWith(clone);
		} finally {
			options.vnode = prev;
		}
	});
});
