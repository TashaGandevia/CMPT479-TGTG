import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function make(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies the original props', () => {
		const vnode = make('div', { a: 1, b: 2 }, 'k', null);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = make('div', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const vnode = make('div', {}, 'orig', ref);
		const clone = cloneElement(vnode, { x: 1 });
		expect(clone.key).toBe('orig');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = make('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = make('div', {}, 'orig', undefined);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = make('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('does not treat ref as a ref for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = make(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = make('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {});
		expect(clone.props.children).toBe('old');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = make('div', { children: 'old' }, undefined, undefined);
		const child = { type: 'span' };
		const clone = cloneElement(vnode, {}, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = make('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children argument', () => {
		const vnode = make('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('handles explicitly passed undefined children', () => {
		const vnode = make('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('works when props is null or undefined', () => {
		const vnode = make('div', { a: 1 }, 'k', undefined);
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});
});
