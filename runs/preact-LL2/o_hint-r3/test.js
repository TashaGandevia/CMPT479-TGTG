import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn(),
	// other exports that may be imported elsewhere
	unmount: vi.fn(),
	applyRef: vi.fn()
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
	let fakeDocument;
	let originalRoot;

	beforeEach(() => {
		diff.mockClear();
		commitRoot.mockClear();
		fakeDocument = {
			documentElement: makeParent({ tag: 'html' })
		};
		vi.stubGlobal('document', fakeDocument);
		originalRoot = options._root;
		options._root = undefined;
	});

	afterEach(() => {
		options._root = originalRoot;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
	});

	it('calls diff once with the expected arguments on first render', () => {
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
		expect(Array.isArray(args[5])).toBe(true);
		expect(args[7]).toBe(child1);
	});

	it('uses the previous tree as oldVNode on subsequent renders', () => {
		const parent = makeParent({ firstChild: { nodeName: 'X' } });
		render({ type: 'div', props: {} }, parent);
		const firstTree = parent._children;
		const dom = { nodeName: 'DIV' };
		firstTree._dom = dom;

		render({ type: 'span', props: {} }, parent);

		expect(diff).toHaveBeenCalledTimes(2);
		const args = diff.mock.calls[1];
		expect(args[1]).not.toBe(firstTree);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(dom);
	});

	it('calls commitRoot with the queues and the new root vnode', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const [commitQueue, root, refQueue] = commitRoot.mock.calls[0];
		expect(commitQueue).toBe(diff.mock.calls[0][6]);
		expect(refQueue).toBe(diff.mock.calls[0][9]);
		expect(root).toBe(parent._children);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('uses document.documentElement when parentDom is document', () => {
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		expect(diff.mock.calls[0][0]).toBe(fakeDocument.documentElement);
		expect(fakeDocument.documentElement._children).toBeDefined();
		expect(fakeDocument._children).toBeUndefined();
	});

	it('invokes options._root with vnode and parentDom', () => {
		options._root = vi.fn();
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
	});

	it('invokes options._root with documentElement when rendering into document', () => {
		options._root = vi.fn();
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);
		expect(options._root).toHaveBeenCalledWith(
			vnode,
			fakeDocument.documentElement
		);
	});

	it('ignores previous tree and passes hydrate flag when vnode has MODE_HYDRATE', () => {
		const child = { nodeName: 'P' };
		const parent = makeParent({
			firstChild: child,
			childNodes: [child]
		});
		render({ type: 'div', props: {} }, parent);
		parent._children._dom = { nodeName: 'OLD' };

		const hydrateVNode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(hydrateVNode, parent);

		const args = diff.mock.calls[1];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
		expect(args[8]).toBeTruthy();
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		render(null, parent);

		expect(parent._children.props.children).toEqual([null]);
		expect(diff).toHaveBeenCalledTimes(1);
		expect(diff.mock.calls[0][8]).toBeFalsy();
		expect(commitRoot).toHaveBeenCalledTimes(1);
	});
});
