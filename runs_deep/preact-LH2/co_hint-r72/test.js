import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies props from the original vnode into a new props object', () => {
		const original = createVNode('div', { id: 'a', title: 't' }, undefined, undefined);
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createVNode('div', { id: 'a', title: 't' }, undefined, undefined);
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props).toEqual({ id: 'b', title: 't', className: 'c' });
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = {};
		const original = createVNode('div', {}, 'k1', ref);
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key from props and does not put it in props', () => {
		const original = createVNode('div', {}, 'k1', undefined);
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createVNode('div', {}, 'k1', undefined);
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const oldRef = {};
		const newRef = {};
		const original = createVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref as a vnode ref for function (component) types', () => {
		const Comp = () => null;
		const oldRef = {};
		const newRef = {};
		const original = createVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children prop when no children argument is passed', () => {
		const original = createVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child as-is when exactly one children argument is passed', () => {
		const original = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(original, {}, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const original = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(original, {}, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('does not wrap an array passed as a single children argument', () => {
		const original = createVNode('div', {}, undefined, undefined);
		const kids = ['a', 'b'];
		const clone = cloneElement(original, {}, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('overrides children with undefined when explicitly passed as third argument', () => {
		const original = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(original, {}, undefined);

		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over children in props', () => {
		const original = createVNode('div', {}, undefined, undefined);
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('works when props is null or undefined', () => {
		const original = createVNode('span', { id: 'a' }, 'k', undefined);

		expect(cloneElement(original, null).props).toEqual({ id: 'a' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'a' });
		expect(cloneElement(original, null).key).toBe('k');
	});

	it('preserves the vnode type for component vnodes', () => {
		const Comp = () => null;
		const original = createVNode(Comp, { a: 1 }, undefined, undefined);
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
