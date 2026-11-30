import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('keeps the type and copies the props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('b');
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('b');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('handles undefined and null props', () => {
		const vnode = createElement('span', { a: 1 });
		expect(cloneElement(vnode, undefined).props.a).toBe(1);
		expect(cloneElement(vnode, null).props.a).toBe(1);
	});

	it('preserves the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the given key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('overrides the ref for DOM element vnodes and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: undefined, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children as an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when only one children argument is given', () => {
		const vnode = createElement('div');
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('explicit children argument overrides children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props if no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('clears children when undefined is explicitly passed as the children argument', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('works with function component types', () => {
		const Comp = props => props.children;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
