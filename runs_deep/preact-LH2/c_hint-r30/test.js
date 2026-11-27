import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

vi.mock('../src/create-element.js', async importOriginal => {
	const actual = await importOriginal();
	return {
		...actual,
		createVNode: vi.fn(() => ({ mocked: true }))
	};
});

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('returns the result of createVNode', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {});
		expect(result).toEqual({ mocked: true });
		expect(createVNode).toHaveBeenCalledTimes(1);
	});

	it('passes type and null original as last argument', () => {
		const vnode = { type: 'div', props: {}, key: 'k', ref: null };
		cloneElement(vnode, {});
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[4]).toBeNull();
	});

	it('copies original props and overrides with new props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		cloneElement(vnode, { b: 3, c: 4 });
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		cloneElement(vnode, { a: 2, z: 1 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(createVNode.mock.calls[0][1]).not.toBe(vnode.props);
	});

	it('handles undefined props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		cloneElement(vnode);
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 'new' });
		const args = createVNode.mock.calls[0];
		expect(args[2]).toBe('new');
		expect(args[1]).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when no key given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('falls back to vnode.key when provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[3]).toBe(newRef);
		expect(args[1]).not.toHaveProperty('ref');
	});

	it('falls back to vnode.ref when no ref given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][3]).toBe(oldRef);
	});

	it('does not treat ref as a vnode ref for function components', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe(Comp);
		expect(args[3]).toBe(oldRef);
		expect(args[1].ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('orig');
	});

	it('sets a single child as-is when exactly three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		cloneElement(vnode, {}, 'child');
		expect(createVNode.mock.calls[0][1].children).toBe('child');
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props when children arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, { children: 'prop' }, 'arg');
		expect(createVNode.mock.calls[0][1].children).toBe('arg');
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		cloneElement(vnode, {}, undefined);
		expect(createVNode.mock.calls[0][1].children).toBeUndefined();
	});
});
