import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props into a new vnode', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const cloned = cloneElement(original);

		expect(cloned).not.toBe(original);
		expect(cloned.type).toBe('div');
		expect(cloned.props).not.toBe(original.props);
		expect(cloned.props.id).toBe('a');
		expect(cloned.props.title).toBe('b');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const cloned = cloneElement(original, { id: 'z', extra: 1 });

		expect(cloned.props.id).toBe('z');
		expect(cloned.props.title).toBe('b');
		expect(cloned.props.extra).toBe(1);

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.key).toBe('k1');
		expect(cloned.ref).toBe(ref);
	});

	it('uses a new key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 'k2' });

		expect(cloned.key).toBe('k2');
		expect('key' in cloned.props).toBe(false);
		expect(original.key).toBe('k1');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 0 });

		expect(cloned.key).toBe('k1');
	});

	it('uses a new ref from props for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.ref).toBe(newRef);
		expect('ref' in cloned.props).toBe(false);
		expect(original.ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const original = createElement(Comp, {});
		const cloned = cloneElement(original, { ref });

		expect(cloned.props.ref).toBe(ref);
		expect(cloned.ref).toBeFalsy();
	});

	it('keeps existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single children argument directly', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'world');

		expect(cloned.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('sets multiple children arguments as an array', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'a', 'b', 'c');

		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
		expect(original.props.children).toBe('hello');
	});

	it('overrides a children prop with an explicit children argument', () => {
		const original = createElement('div', null);
		const cloned = cloneElement(original, { children: 'from-props' }, 'arg');

		expect(cloned.props.children).toBe('arg');
	});

	it('uses the children prop when no children argument is given', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, { children: 'from-props' });

		expect(cloned.props.children).toBe('from-props');
	});

	it('passing explicit undefined children sets children to undefined', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, null, undefined);

		expect(cloned.props.children).toBeUndefined();
	});

	it('works with undefined props', () => {
		const original = createElement('span', { id: 'q' });
		const cloned = cloneElement(original, undefined);

		expect(cloned.type).toBe('span');
		expect(cloned.props.id).toBe('q');
	});
});
