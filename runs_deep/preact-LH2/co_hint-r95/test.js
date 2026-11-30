import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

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

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('handles null/undefined props', () => {
		const original = createElement('div', { id: 'a' });
		expect(cloneElement(original, null).props).toEqual({ id: 'a' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'a' });
	});

	it('preserves key and ref of the original when not overridden', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('does not put key or ref into props', () => {
		const original = createElement('div', { id: 'a' });
		const ref = () => {};
		const clone = cloneElement(original, { key: 'k', ref });

		expect(clone.props).not.toHaveProperty('key');
		expect(clone.props).not.toHaveProperty('ref');
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and ref of the original for DOM elements', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { key: 'old', ref: oldRef });
		const clone = cloneElement(original, { key: 'new', ref: newRef });

		expect(clone.key).toBe('new');
		expect(clone.ref).toBe(newRef);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'old' });
		expect(cloneElement(original, { key: 0 }).key).toBe('old');
		expect(cloneElement(original, { key: '' }).key).toBe('old');
	});

	it('ignores a new ref when the vnode type is a function', () => {
		function Comp() {
			return null;
		}
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('still applies a new key for function components', () => {
		function Comp() {
			return null;
		}
		const original = createElement(Comp, { key: 'a' });
		expect(cloneElement(original, { key: 'b' }).key).toBe('b');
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
	});

	it('sets children as an array when several children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array as a single child unchanged', () => {
		const original = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(original, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children arguments override props.children', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'from props' }, 'arg');

		expect(clone.props.children).toBe('arg');
	});

	it('props.children is used when no children arguments are passed', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, { children: 'from props' });

		expect(clone.props.children).toBe('from props');
	});

	it('does not apply defaultProps of the component type', () => {
		function Comp() {
			return null;
		}
		Comp.defaultProps = { foo: 'default' };
		const original = createElement(Comp, { foo: undefined });
		const clone = cloneElement(original, { foo: undefined });

		expect(clone.props.foo).toBeUndefined();
	});

	it('calls options.vnode hook for the new vnode', () => {
		const hook = vi.fn();
		const original = createElement('div', { id: 'a' });
		options.vnode = hook;

		const clone = cloneElement(original, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('creates a vnode distinct from the original (different identity)', () => {
		const original = createElement('span', { a: 1 });
		const c1 = cloneElement(original);
		const c2 = cloneElement(original);

		expect(c1).not.toBe(c2);
		expect(c1.props).not.toBe(c2.props);
	});
});
