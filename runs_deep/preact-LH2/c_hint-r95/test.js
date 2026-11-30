import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element', async () => {
	const actual = await vi.importActual('../src/create-element');
	return {
		...actual,
		createVNode: vi.fn(actual.createVNode)
	};
});

import { cloneElement } from '../src/clone-element.js';
import { createElement, createVNode } from '../src/create-element';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('handles null/undefined props', () => {
		const vnode = createElement('span', { a: 1 });
		expect(cloneElement(vnode, null).props.a).toBe(1);
		expect(cloneElement(vnode, undefined).props.a).toBe(1);
	});

	it('keeps original key when none is provided', () => {
		const vnode = createElement('div', { key: 'orig' });
		expect(cloneElement(vnode, {}).key).toBe('orig');
	});

	it('overrides key when provided and does not put it in props', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to original key when provided key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
	});

	it('keeps original ref when none is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides ref for DOM element types', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('does not treat ref as a vnode ref for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref });
		expect(clone.ref).toBeFalsy();
		expect(clone.props.ref).toBe(ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit undefined child overrides existing children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('calls createVNode with type, props, key, ref and null original', () => {
		const ref = () => {};
		const vnode = createElement('div', { id: 'a', key: 'k', ref });
		createVNode.mockClear();
		cloneElement(vnode, { id: 'b' });
		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[1].id).toBe('b');
		expect(args[2]).toBe('k');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBeNull();
	});

	it('returns a new vnode with a different _original id', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode);
		expect(clone._original).not.toBe(vnode._original);
	});
});
