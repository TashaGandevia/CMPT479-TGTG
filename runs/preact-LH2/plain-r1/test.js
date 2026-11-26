import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type', () => {
		const original = createElement('div', { id: 'a' });
		const clone = cloneElement(original);
		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
	});

	it('copies the props of the original vnode', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(original);
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
	});

	it('overrides and adds props', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(original, { id: 'z', className: 'c' });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('b');
		expect(clone.props.className).toBe('c');
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'z', extra: 1 });
		expect(original.props).toEqual({ id: 'a' });
	});

	it('keeps the original key when none is supplied', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'x' });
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

	it('keeps the original ref when none is supplied', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and keeps it out of props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props).not.toHaveProperty('ref');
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

	it('keeps the original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');
		expect(clone.props.children).toBe('world');
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('prefers explicit children arguments over a children prop', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'prop' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('uses a children prop when no children arguments are passed', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'prop' });
		expect(clone.props.children).toBe('prop');
	});

	it('works when props is null or undefined', () => {
		const original = createElement('div', { id: 'a' });
		expect(cloneElement(original, null).props).toEqual({ id: 'a' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'a' });
	});

	it('works with function component types', () => {
		const Comp = props => props.value;
		const original = createElement(Comp, { value: 1 });
		const clone = cloneElement(original, { value: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.value).toBe(2);
	});
});
