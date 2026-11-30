import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(original);

		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
	});

	it('returns a new vnode and a new props object', () => {
		const original = createElement('div', { id: 'a' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(original, { id: 'z', extra: 42 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('b');
		expect(clone.props.extra).toBe(42);
	});

	it('works when props is null or undefined', () => {
		const original = createElement('div', { id: 'a' });

		expect(cloneElement(original, null).props).toEqual({ id: 'a' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'a' });
	});

	it('keeps the original key when none is given', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not put it into props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('does not treat ref as a vnode ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');

		expect(clone.props.children).toBe('world');
	});

	it('sets children as an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when only one child argument is given', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides props.children', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('works with plain vnode-like objects', () => {
		const ref = vi.fn();
		const vnode = { type: 'span', props: { a: 1 }, key: 'k', ref };
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe('span');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});
});
