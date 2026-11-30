import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('works when props are undefined or null', () => {
		const vnode = createElement('div', { id: 'a' });
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
		expect(cloneElement(vnode, null).props.id).toBe('a');
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
	});

	it('does not mutate the original vnode or its props', () => {
		const vnode = createElement('div', { id: 'a' });
		const originalProps = vnode.props;
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');

		expect(vnode.props).toBe(originalProps);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
		expect(vnode.props.children).toBeUndefined();
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('uses the key from props and does not leave it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('uses the ref from props for DOM element vnodes', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('ignores a ref from props for function component vnodes', () => {
		function Comp() {
			return null;
		}
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
	});

	it('does not set a ref on a function component clone when only props ref given', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: () => {} });
		expect(clone.ref).toBeFalsy();
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('passes an array child through unchanged with three arguments', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets an array with two children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('overrides children passed in props with the children arguments', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('clones function component vnodes with the same type', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
