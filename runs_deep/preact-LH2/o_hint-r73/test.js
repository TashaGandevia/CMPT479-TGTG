import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);
		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
		expect(clone.props).not.toBe(original.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(original.props.id).toBe('a');
		expect(original.props.className).toBeUndefined();
	});

	it('keeps the original key when none is given', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'x' });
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
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('uses a new ref from props for DOM element types and not in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const original = createElement(Comp, {});
		const clone = cloneElement(original, { ref });
		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBeFalsy();
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is given', () => {
		const original = createElement('div', null, 'old');
		const child = createElement('span', null);
		const clone = cloneElement(original, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple children are given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array as children through unchanged when given as one argument', () => {
		const original = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(original, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('overrides children from props with the children argument', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});

	it('handles undefined or null props', () => {
		const original = createElement('div', { id: 'a' });
		expect(cloneElement(original, null).props.id).toBe('a');
		expect(cloneElement(original, undefined).props.id).toBe('a');
	});
});
