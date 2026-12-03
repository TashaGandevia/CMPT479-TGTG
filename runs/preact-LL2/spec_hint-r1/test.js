import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import { Fragment } from '../src/create-element';
import options from '../src/options';

function makeParent(extra = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { fake: 'doc' },
		...extra
	};
}

describe('render', () => {
	let originalRoot;
	let fakeDocument;

	beforeEach(() => {
		diff.mockClear();
		commitRoot.mockClear();
		originalRoot = options._root;
		fakeDocument = { documentElement: makeParent({ isDocEl: true }) };
		vi.stubGlobal('document', fakeDocument);
	});

	afterEach(() => {
		options._root = originalRoot;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment vnode wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with the expected arguments for a first render into an empty node', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(diff).toHaveBeenCalledTimes(1);
		const args = diff.mock.calls[0];
		expect(args[0]).toBe(parent);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[3]).toBe(EMPTY_OBJ);
		expect(args[4]).toBe(parent.namespaceURI);
		expect(args[5]).toBeNull();
		expect(Array.isArray(args[6])).toBe(true);
		expect(args[6]).toHaveLength(0);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing child nodes as excess DOM children on first render', () => {
		const child1 = { nodeName: 'A' };
		const child2 = { nodeName: 'B' };
		const parent = makeParent({
			firstChild: child1,
			childNodes: [child1, child2]
		});
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([child1, child2]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(child1);
	});

	it('uses the previous tree as old vnode on re-render', () => {
		const parent = makeParent();
		const first = { type: 'div', props: {} };
		render(first, parent);
		const firstTree = parent._children;
		firstTree._dom = { fake: 'dom' };

		diff.mockClear();
		const second = { type: 'span', props: {} };
		render(second, parent);

		const args = diff.mock.calls[0];
		expect(args[1]).toBe(parent._children);
		expect(parent._children).not.toBe(firstTree);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(firstTree._dom);
	});

	it('ignores the previous tree when hydrating', () => {
		const firstChild = { nodeName: 'DIV' };
		const parent = makeParent({
			firstChild,
			childNodes: [firstChild],
			_children: { _dom: { old: true } }
		});
		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([firstChild]);
		expect(args[7]).toBe(firstChild);
		expect(args[8]).toBeTruthy();
	});

	it('is not hydrating when vnode has no hydrate flag', () => {
		const parent = makeParent();
		render({ type: 'div', props: {}, _flags: 0 }, parent);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		expect(() => render(null, parent)).not.toThrow();
		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('replaces document with document.documentElement', () => {
		render({ type: 'div', props: {} }, fakeDocument);

		const args = diff.mock.calls[0];
		expect(args[0]).toBe(fakeDocument.documentElement);
		expect(fakeDocument.documentElement._children).toBeDefined();
		expect(fakeDocument._children).toBeUndefined();
	});

	it('calls options._root with vnode and parentDom when defined', () => {
		options._root = vi.fn();
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls options._root with documentElement when rendering into document', () => {
		options._root = vi.fn();
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		expect(options._root).toHaveBeenCalledWith(
			vnode,
			fakeDocument.documentElement
		);
	});

	it('does not throw if options._root is not set', () => {
		options._root = undefined;
		expect(() => render({ type: 'div', props: {} }, makeParent())).not.toThrow();
	});

	it('calls commitRoot with the same queues passed to diff', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const [commitQueue, root, refQueue] = commitRoot.mock.calls[0];
		const diffArgs = diff.mock.calls[0];
		expect(commitQueue).toBe(diffArgs[6]);
		expect(refQueue).toBe(diffArgs[9]);
		expect(root).toBe(parent._children);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});
});
