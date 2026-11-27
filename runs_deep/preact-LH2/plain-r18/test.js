import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
	});

	it('works when props argument is null or undefined', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, null).props).toEqual({ id: 'x' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'x' });
	});

	it('keeps the original key when no key is given', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'a' });

		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not put it in props', () => {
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

	it('keeps the original ref when no ref is given', () => {
		const ref = vi.fn();
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'a' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not put it in props', () => {
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const original = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });

		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('preserves the original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const child = createElement('span', null);
		const clone = cloneElement(original, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when a single argument is given', () => {
		const original = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(original, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('overrides children with undefined when explicitly passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses props.children when no children argument is given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'new' });

		expect(clone.props.children).toBe('new');
	});

	it('preserves function component type', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
