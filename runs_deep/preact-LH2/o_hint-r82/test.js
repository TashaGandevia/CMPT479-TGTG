import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and props', () => {
		const vnode = createElement('div', { id: 'a', class: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.class).toBe('b');
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('does not copy key into props, and uses it as the vnode key', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('keeps the original key when none is provided', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode).key).toBe('old');
		expect(cloneElement(vnode, { id: 'x' }).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('overrides ref for DOM element vnodes and keeps it out of props', () => {
		const r1 = () => {};
		const r2 = () => {};
		const vnode = createElement('div', { ref: r1 });
		const clone = cloneElement(vnode, { ref: r2 });
		expect(clone.ref).toBe(r2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref when none is provided', () => {
		const r1 = () => {};
		const vnode = createElement('div', { ref: r1 });
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(r1);
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const r = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: r });
		expect(clone.props.ref).toBe(r);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
		expect(vnode.props.children).toBe('old');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when only one child argument is given', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('overrides children from props with the children arguments', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children arguments are given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('explicitly passing undefined as children clears children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 's' });
		expect(cloneElement(vnode, null).props.id).toBe('s');
		expect(cloneElement(vnode, undefined).props.id).toBe('s');
	});

	it('preserves function component types', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
