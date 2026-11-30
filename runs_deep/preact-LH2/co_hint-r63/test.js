import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves type and copies props without mutating the original', () => {
		const original = createElement('div', { id: 'a', className: 'x' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('x');
	});

	it('overrides and adds props without mutating the original props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', lang: 'en' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.lang).toBe('en');
		expect(original.props.id).toBe('a');
		expect(original.props.lang).toBeUndefined();
	});

	it('keeps the original key when none is given', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'z' });
		expect(clone.key).toBe('k1');
	});

	it('uses a new key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'q' });
		expect(clone.ref).toBe(ref);
	});

	it('uses a new ref for DOM element types and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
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
		expect(original.props.children).toBe('hello');
	});

	it('sets an array of children when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed as third arg', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('works when props is null or undefined', () => {
		const original = createElement('span', { id: 's' });
		expect(cloneElement(original, null).props.id).toBe('s');
		expect(cloneElement(original, undefined).props.id).toBe('s');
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
