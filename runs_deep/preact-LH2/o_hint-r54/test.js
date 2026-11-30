import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves type and copies props into a new object', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('overrides and adds props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', other: true });

		expect(vnode.props.id).toBe('a');
		expect('other' in vnode.props).toBe(false);
	});

	it('keeps original key and ref when none provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('ignores ref in props when vnode type is a function', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(ref1);
	});

	it('passes ref through to normalized props for function types', () => {
		const ref2 = () => {};
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, null);
		const clone = cloneElement(vnode, { ref: ref2 });

		// ref goes into props since it's not treated as a ref for function types
		expect(clone.props.ref).toBe(ref2);
		expect(clone.ref).toBeFalsy();
	});

	it('keeps existing children when no children argument is given', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('does not wrap an array child passed as the single children argument', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('works with undefined or null props', () => {
		const vnode = createElement('span', { id: 's' });

		expect(cloneElement(vnode, undefined).props.id).toBe('s');
		expect(cloneElement(vnode, null).props.id).toBe('s');
	});

	it('gives the clone a new vnode identity (_original differs)', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode);

		expect(clone._original).not.toBe(vnode._original);
	});
});
