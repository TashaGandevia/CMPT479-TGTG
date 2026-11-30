import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original);

		expect(cloned).not.toBe(original);
		expect(cloned.type).toBe('div');
		expect(cloned.props).not.toBe(original.props);
		expect(cloned.props.id).toBe('a');
		expect(cloned.props.title).toBe('t');
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('overrides existing props and adds new ones', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original, { id: 'b', extra: 42 });

		expect(cloned.props.id).toBe('b');
		expect(cloned.props.title).toBe('t');
		expect(cloned.props.extra).toBe(42);
	});

	it('works when props argument is undefined or null', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, undefined).props.id).toBe('x');
		expect(cloneElement(original, null).props.id).toBe('x');
	});

	it('keeps the original key when no key is given', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { id: 'a' });
		expect(cloned.key).toBe('k1');
	});

	it('overrides the key and does not put it into props', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 'k2' });
		expect(cloned.key).toBe('k2');
		expect(cloned.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 0 });
		expect(cloned.key).toBe('k1');
	});

	it('keeps the original ref when no ref is given', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const cloned = cloneElement(original, { id: 'a' });
		expect(cloned.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and keeps it out of props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const cloned = cloneElement(original, { ref: ref2 });
		expect(cloned.ref).toBe(ref2);
		expect(cloned.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		function Foo() {
			return null;
		}
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement(Foo, { ref: ref1 });
		const cloned = cloneElement(original, { ref: ref2 });

		expect(cloned.type).toBe(Foo);
		expect(cloned.ref).toBe(ref1);
		expect(cloned.props.ref).toBe(ref2);
	});

	it('preserves existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { id: 'a' });
		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, null, 'new');
		expect(cloned.props.children).toBe('new');
	});

	it('passes an array child through as-is when a single argument', () => {
		const original = createElement('div');
		const arr = ['a', 'b'];
		const cloned = cloneElement(original, null, arr);
		expect(cloned.props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, null, 'a', 'b', 'c');
		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit children argument overrides children given in props', () => {
		const original = createElement('div');
		const cloned = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(cloned.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, { children: 'fromProps' });
		expect(cloned.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, null, undefined);
		expect(cloned.props.children).toBeUndefined();
	});

	it('does not mutate the original children when cloning with new ones', () => {
		const original = createElement('div', null, 'old');
		cloneElement(original, null, 'new');
		expect(original.props.children).toBe('old');
	});
});
