import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = makeVNode('div', { a: 1, b: 'two' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual({ a: 1, b: 'two' });
	});

	it('does not mutate the original vnode props', () => {
		const original = makeVNode('div', { a: 1 });
		cloneElement(original, { a: 2, c: 3 }, 'child');

		expect(original.props).toEqual({ a: 1 });
	});

	it('overrides and adds props from the props argument', () => {
		const original = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(original, { b: 20, c: 30 });

		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('handles null and undefined props', () => {
		const original = makeVNode('span', { a: 1 });

		expect(cloneElement(original, null).props).toEqual({ a: 1 });
		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const original = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(original, { a: 1 });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const original = makeVNode('div', {}, 'old');
		const clone = cloneElement(original, { key: 'new', a: 1 });

		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const original = makeVNode('div', {}, 'old');
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children argument is given', () => {
		const original = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(original, { a: 1 });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when a third argument is given', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('overrides children with undefined when third argument is explicitly undefined', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when more than one child is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when only one child argument is given', () => {
		const original = makeVNode('div', {});
		const kids = ['x', 'y'];
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('children argument takes precedence over children in props', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});
});
