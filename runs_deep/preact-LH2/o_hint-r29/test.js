import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props into a new vnode', () => {
		const original = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('does not mutate the original vnode props', () => {
		const original = makeVNode('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 }, 'child');

		expect(original.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props from the props argument', () => {
		const original = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 42 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 42 });
	});

	it('handles a vnode with no props object', () => {
		const original = { type: 'span', props: null, key: undefined, ref: undefined };
		const clone = cloneElement(original, { a: 1 });

		expect(clone.props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const original = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const original = makeVNode('div', {}, 'old');
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = makeVNode('div', {}, 'old');
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('old');
		expect('key' in clone.props).toBe(false);
	});

	it('uses ref from props for host elements and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const original = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('old');
	});

	it('sets a single child when one children argument is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, {}, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets an array of children when multiple children are passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, {}, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passing an array as the single child keeps that array', () => {
		const original = makeVNode('div', {});
		const arr = ['a', 'b'];
		const clone = cloneElement(original, {}, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, {}, undefined);

		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children passed as arguments override children in props', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used if no children argument is given', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});
});
