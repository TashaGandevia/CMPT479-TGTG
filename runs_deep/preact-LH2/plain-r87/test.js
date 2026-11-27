import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import options from '../src/options.js';

function Comp() {
	return null;
}

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createVNode('div', { id: 'a', title: 't' }, 'k', undefined);
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.key).toBe('k');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createVNode('div', { id: 'a', title: 't' }, undefined, undefined);
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('works when props is undefined or null', () => {
		const original = createVNode('span', { a: 1 }, undefined, undefined);
		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in the props object', () => {
		const original = createVNode('div', { id: 'a' }, 'old', undefined);
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ id: 'a' });
		expect('key' in clone.props).toBe(false);
	});

	it('keeps the original key when no key is given', () => {
		const original = createVNode('div', {}, 'old', undefined);
		expect(cloneElement(original, { id: 'x' }).key).toBe('old');
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const original = createVNode('div', {}, 'old', undefined);
		expect(cloneElement(original, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const original = createVNode('div', {}, undefined, oldRef);
		expect(cloneElement(original, { id: 'x' }).ref).toBe(oldRef);
	});

	it('has no ref when neither the original nor props provide one', () => {
		const original = createVNode('div', {}, undefined, undefined);
		expect(cloneElement(original, {}).ref).toBeFalsy();
	});

	it('treats ref as a regular prop for function component types', () => {
		const newRef = () => {};
		const original = createVNode(Comp, {}, undefined, undefined);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBeFalsy();
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child directly (not wrapped in an array)', () => {
		const original = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(original, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets multiple children as an array', () => {
		const original = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(original, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children arguments', () => {
		const original = createVNode('div', {}, undefined, undefined);
		const clone = cloneElement(original, { children: 'from-props' }, 'from-args');
		expect(clone.props.children).toBe('from-args');
	});

	it('uses children from props when no children arguments are given', () => {
		const original = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(original, { children: 'from-props' });
		expect(clone.props.children).toBe('from-props');
	});

	it('explicitly passing undefined children clears the children', () => {
		const original = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(original, {}, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('creates the vnode via createVNode so options.vnode is invoked', () => {
		const prev = options.vnode;
		const hook = vi.fn();
		options.vnode = hook;
		try {
			const original = createVNode('div', {}, undefined, undefined);
			hook.mockClear();
			const clone = cloneElement(original, { id: 'x' });
			expect(hook).toHaveBeenCalledTimes(1);
			expect(hook).toHaveBeenCalledWith(clone);
		} finally {
			options.vnode = prev;
		}
	});
});
