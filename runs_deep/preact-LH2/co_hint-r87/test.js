import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type and props of the original vnode', () => {
		const original = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'z', extra: 1 });

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('overrides and adds props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 5 });

		expect(clone.props).toMatchObject({ id: 'b', title: 't', extra: 5 });
	});

	it('preserves key and ref of the original when none provided', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to original key when provided key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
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
		const clone = cloneElement(original, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'bye');

		expect(clone.props.children).toBe('bye');
	});

	it('sets multiple children arguments as an array', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('handles undefined / null props', () => {
		const original = createElement('span', { id: 's' });

		expect(cloneElement(original, null).props.id).toBe('s');
		expect(cloneElement(original, undefined).props.id).toBe('s');
	});

	it('creates a fresh vnode with a new _original id and calls options.vnode', () => {
		const hook = vi.fn();
		const original = createElement('div');
		options.vnode = hook;
		const clone = cloneElement(original, { id: 'q' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
		expect(clone._original).not.toBe(original._original);
	});
});
