import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('copies the type and props of the original vnode into a new vnode', () => {
		const original = makeVNode('div', { id: 'a', className: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = makeVNode('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 }, 'child');

		expect(original.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props from the second argument', () => {
		const original = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'z', extra: 5 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(5);
	});

	it('handles null props', () => {
		const original = makeVNode('div', { id: 'a' });
		const clone = cloneElement(original, null);

		expect(clone.props).toEqual({ id: 'a' });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const original = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const original = makeVNode('div', {}, 'k1');
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the supplied key is falsy', () => {
		const original = makeVNode('div', {}, 'k1');
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('uses ref from props for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is given', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('old');
	});

	it('keeps the original children when only vnode is passed', () => {
		const original = makeVNode('div', { children: ['a', 'b'] });
		const clone = cloneElement(original);

		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('sets a single child as-is when exactly one child is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children arguments', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when an explicit undefined child is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('preserves function component type', () => {
		const Comp = () => null;
		const clone = cloneElement(makeVNode(Comp, { a: 1 }), { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
