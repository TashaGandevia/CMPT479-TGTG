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

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('keeps the original key when no key is provided', () => {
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

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('uses a ref from props for non-function types and keeps it out of props', () => {
		const ref = () => {};
		const original = createElement('div', null);
		const clone = cloneElement(original, { ref });
		expect(clone.ref).toBe(ref);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('does not treat ref as a vnode ref for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const original = createElement(Comp, null);
		const clone = cloneElement(original, { ref });
		expect(clone.ref).toBe(original.ref);
		expect(clone.ref).not.toBe(ref);
		expect(clone.props.ref).toBe(ref);
	});

	it('preserves existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one child argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');
		expect(clone.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with an explicitly passed undefined third argument', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div', null);
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is passed', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('works with undefined props', () => {
		const original = createElement('span', { id: 'q' });
		const clone = cloneElement(original, undefined);
		expect(clone.type).toBe('span');
		expect(clone.props.id).toBe('q');
	});
});
