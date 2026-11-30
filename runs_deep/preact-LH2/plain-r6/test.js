import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', lang: 'en' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.lang).toBe('en');

		expect(original.props.id).toBe('a');
		expect(original.props.lang).toBeUndefined();
	});

	it('handles null or undefined props', () => {
		const original = createElement('div', { id: 'a' });
		expect(cloneElement(original, null).props.id).toBe('a');
		expect(cloneElement(original, undefined).props.id).toBe('a');
	});

	it('keeps the original key when no key is given', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('keeps the original ref when no ref is given', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const original = { type: Comp, props: {}, key: undefined, ref: ref1 };
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('preserves original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');
		expect(clone.props.children).toBe('new');
		expect(original.props.children).toBe('old');
	});

	it('does not wrap a single array child', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('sets children as an array when multiple children arguments are passed', () => {
		const original = createElement('div');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used if no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('works with function component types', () => {
		const Comp = props => props.children;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
