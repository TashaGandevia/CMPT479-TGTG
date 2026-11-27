import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props.id).toBe('a');
		expect('extra' in original.props).toBe(false);
	});

	it('overrides and adds props from the props argument', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 42 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(42);
	});

	it('works when props is null or undefined', () => {
		const original = createElement('div', { id: 'a' });
		expect(cloneElement(original, null).props.id).toBe('a');
		expect(cloneElement(original, undefined).props.id).toBe('a');
	});

	it('keeps the original key when none is provided', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('uses the key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to original key when provided key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref for DOM element when none is provided', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { ref });
		expect(clone.ref).toBeUndefined();
		expect(clone.props.ref).toBe(ref);
	});

	it('preserves original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });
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

	it('overrides children when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const original = createElement('div', null);
		const clone = cloneElement(original, { children: 'from-props' }, 'from-arg');
		expect(clone.props.children).toBe('from-arg');
	});

	it('uses props.children when no children argument is given', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, { children: 'from-props' });
		expect(clone.props.children).toBe('from-props');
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
