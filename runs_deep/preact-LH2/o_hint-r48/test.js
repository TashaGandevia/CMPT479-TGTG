import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props into a new object', () => {
		const original = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = makeVNode('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const original = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('works with null or undefined props', () => {
		const original = makeVNode('span', { a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const original = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('leaves key and ref undefined when neither vnode nor props have them', () => {
		const clone = cloneElement(makeVNode('div', {}), {});
		expect(clone.key).toBeUndefined();
		expect(clone.ref).toBeUndefined();
	});

	it('takes key from props and does not put it into the props', () => {
		const original = makeVNode('div', {}, 'old');
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = makeVNode('div', {}, 'old');
		expect(cloneElement(original, { key: 0 }).key).toBe('old');
		expect(cloneElement(original, { key: '' }).key).toBe('old');
	});

	it('takes ref from props for non-function types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not extract ref for function (component) types; it stays as a prop', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const original = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const original = makeVNode('div', { children: 'old' });
		const child = makeVNode('span', {});
		const clone = cloneElement(original, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets multiple children arguments as an array', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children argument', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'from-props' }, 'arg');

		expect(clone.props.children).toBe('arg');
	});

	it('uses children from props when no children argument is given', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'new' });

		expect(clone.props.children).toBe('new');
	});

	it('explicitly passing undefined as children clears children', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('wraps an array single child without flattening it', () => {
		const original = makeVNode('div', {});
		const arr = ['x', 'y'];
		const clone = cloneElement(original, null, arr);

		expect(clone.props.children).toBe(arr);
	});
});
