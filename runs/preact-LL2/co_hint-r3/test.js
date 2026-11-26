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

function makeDom(overrides = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		ownerDocument: { name: 'ownerDoc' },
		firstChild: null,
		childNodes: [],
		...overrides
	};
}

describe('render', () => {
	let fakeDocument;
	let savedRoot;

	beforeEach(() => {
		fakeDocument = { documentElement: makeDom({ tag: 'html' }) };
		vi.stubGlobal('document', fakeDocument);
		diff.mockClear();
		commitRoot.mockClear();
		savedRoot = options._root;
		options._root = undefined;
	});

	afterEach(() => {
		options._root = savedRoot;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment wrapping the vnode on parentDom._children', () => {
		const dom = makeDom();
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, dom);

		expect(dom._children).toBeDefined();
		expect(dom._children.type).toBe(Fragment);
		expect(dom._children.props.children).toEqual([vnode]);
		expect(dom._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with the expected arguments on first mount of an empty container', () => {
		const dom = makeDom();
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, dom);

		expect(diff).toHaveBeenCalledTimes(1);
		const args = diff.mock.calls[0];
		expect(args[0]).toBe(dom);
		expect(args[1]).toBe(dom._children);
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[3]).toBe(EMPTY_OBJ);
		expect(args[4]).toBe(dom.namespaceURI);
		expect(args[5]).toBeNull();
		expect(Array.isArray(args[6])).toBe(true);
		expect(args[6]).toHaveLength(0);
		expect(args[7]).toBe(dom.firstChild);
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(dom.ownerDocument);
	});

	it('passes existing child nodes as excess DOM children on first mount', () => {
		const a = { n: 'a' };
		const b = { n: 'b' };
		const dom = makeDom({ firstChild: a, childNodes: [a, b] });
		render({ type: 'div', props: {}, _flags: 0 }, dom);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(dom.childNodes);
		expect(args[7]).toBe(a);
	});

	it('reuses the previous tree when rendering again into the same container', () => {
		const dom = makeDom();
		render({ type: 'div', props: {}, _flags: 0 }, dom);
		const first = dom._children;
		first._dom = { name: 'oldDom' };

		const second = { type: 'span', props: {}, _flags: 0 };
		render(second, dom);

		expect(dom._children).not.toBe(first);
		expect(dom._children.props.children[0]).toBe(second);

		const args = diff.mock.calls[1];
		expect(args[1]).toBe(dom._children);
		expect(args[2]).toBe(first);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(first._dom);
	});

	it('does not use excess DOM children on re-render even if the container has children', () => {
		const child = { n: 'c' };
		const dom = makeDom({ firstChild: child, childNodes: [child] });
		render({ type: 'div', props: {}, _flags: 0 }, dom);
		render({ type: 'div', props: {}, _flags: 0 }, dom);

		expect(diff.mock.calls[1][5]).toBeNull();
	});

	it('ignores previous tree and flags hydration when vnode has MODE_HYDRATE', () => {
		const dom = makeDom();
		const old = { type: Fragment, _dom: { x: 1 } };
		dom._children = old;
		const child = { n: 'c' };
		dom.firstChild = child;
		dom.childNodes = [child];

		render({ type: 'div', props: {}, _flags: MODE_HYDRATE }, dom);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
		expect(args[8]).toBeTruthy();
		expect(dom._children).not.toBe(old);
	});

	it('replaces document with document.documentElement', () => {
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, fakeDocument);

		expect(diff.mock.calls[0][0]).toBe(fakeDocument.documentElement);
		expect(fakeDocument.documentElement._children).toBeDefined();
		expect(fakeDocument._children).toBeUndefined();
	});

	it('calls options._root with vnode and the (resolved) parentDom', () => {
		const spy = vi.fn();
		options._root = spy;
		const dom = makeDom();
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, dom);
		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(vnode, dom);

		render(vnode, fakeDocument);
		expect(spy).toHaveBeenLastCalledWith(vnode, fakeDocument.documentElement);
	});

	it('calls options._root before diffing', () => {
		const order = [];
		options._root = () => order.push('root');
		diff.mockImplementationOnce(() => order.push('diff'));
		render({ type: 'div', props: {}, _flags: 0 }, makeDom());
		expect(order).toEqual(['root', 'diff']);
	});

	it('flushes effects with commitRoot using the same queues given to diff', () => {
		const dom = makeDom();
		render({ type: 'div', props: {}, _flags: 0 }, dom);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const diffArgs = diff.mock.calls[0];
		const [commitQueue, root, refQueue] = commitRoot.mock.calls[0];
		expect(commitQueue).toBe(diffArgs[6]);
		expect(root).toBe(dom._children);
		expect(refQueue).toBe(diffArgs[9]);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render({ type: 'div', props: {}, _flags: 0 }, makeDom());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('handles a null vnode (unmounting)', () => {
		const dom = makeDom();
		render(null, dom);
		expect(dom._children.props.children).toEqual([null]);
		expect(diff).toHaveBeenCalledTimes(1);
		expect(diff.mock.calls[0][8]).toBeFalsy();
		expect(commitRoot).toHaveBeenCalledTimes(1);
	});
});
