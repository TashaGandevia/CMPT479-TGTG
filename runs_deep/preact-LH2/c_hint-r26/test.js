import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	it('creates a new vnode with the same type and copied props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('handles null/undefined props', () => {
		const vnode = createElement('span', { id: 'x' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'x' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'x' });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = createElement('div', { key: 'k1' });
		expect(cloneElement(vnode, {}).key).toBe('k1');
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to original key when provided key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and keeps it out of props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not override ref for function (component) types; ref becomes a prop', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('passes through an array child as-is with three arguments', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit undefined child overrides existing children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'prop' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('invokes options.vnode with the new vnode', () => {
		const original = options.vnode;
		const spy = vi.fn();
		options.vnode = spy;
		try {
			const vnode = createElement('div', { id: 'a' });
			spy.mockClear();
			const clone = cloneElement(vnode, { id: 'b' });
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenCalledWith(clone);
		} finally {
			options.vnode = original;
		}
	});

	it('allows options.vnode to modify the cloned vnode', () => {
		const original = options.vnode;
		options.vnode = v => {
			v.props = Object.assign({}, v.props, { hooked: true });
		};
		try {
			const vnode = createElement('div');
			const clone = cloneElement(vnode, { id: 'z' });
			expect(clone.props.hooked).toBe(true);
			expect(clone.props.id).toBe('z');
		} finally {
			options.vnode = original;
		}
	});
});
