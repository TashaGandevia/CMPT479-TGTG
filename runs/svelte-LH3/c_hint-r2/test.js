import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({ hydrating: false, hydrate_node: null }));

vi.mock('../packages/svelte/src/internal/client/dom/hydration.js', () => ({
	get hydrating() {
		return state.hydrating;
	},
	get hydrate_node() {
		return state.hydrate_node;
	},
	set_hydrate_node: (n) => {
		state.hydrate_node = n;
	}
}));

vi.mock('../packages/svelte/src/internal/client/dev/equality.js', () => ({
	init_array_prototype_warnings: () => {}
}));

vi.mock('../packages/svelte/src/internal/client/runtime.js', () => ({
	active_effect: null
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/batch.js', () => ({
	eager_block_effects: null
}));

vi.mock('../packages/svelte/src/internal/flags/index.js', () => ({
	async_mode_flag: false
}));

import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';

class FakeNode {
	constructor() {
		this.parentNode = null;
		this.childNodes = [];
	}
	get firstChild() {
		return this.childNodes[0] ?? null;
	}
	get nextSibling() {
		if (!this.parentNode) return null;
		const s = this.parentNode.childNodes;
		return s[s.indexOf(this) + 1] ?? null;
	}
	appendChild(n) {
		n.parentNode = this;
		this.childNodes.push(n);
		return n;
	}
	before(n) {
		const p = this.parentNode;
		n.parentNode = p;
		p.childNodes.splice(p.childNodes.indexOf(this), 0, n);
	}
	remove() {
		const p = this.parentNode;
		if (p) {
			p.childNodes.splice(p.childNodes.indexOf(this), 1);
			this.parentNode = null;
		}
	}
}

class FakeElement extends FakeNode {
	get nodeType() {
		return 1;
	}
}

class FakeText extends FakeNode {
	constructor(value = '') {
		super();
		this.nodeValue = value;
	}
	get nodeType() {
		return 3;
	}
}

class FakeComment extends FakeNode {
	get nodeType() {
		return 8;
	}
}

describe('child', () => {
	beforeAll(() => {
		const doc = {
			createTextNode: (v) => new FakeText(v),
			createElement: () => new FakeElement()
		};
		vi.stubGlobal('window', {});
		vi.stubGlobal('document', doc);
		vi.stubGlobal('navigator', { userAgent: 'test' });
		vi.stubGlobal('Node', FakeNode);
		vi.stubGlobal('Element', FakeElement);
		vi.stubGlobal('Text', FakeText);
		init_operations();
	});

	beforeEach(() => {
		state.hydrating = false;
		state.hydrate_node = null;
	});

	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			const parent = new FakeElement();
			const a = parent.appendChild(new FakeElement());
			parent.appendChild(new FakeElement());
			expect(child(parent, false)).toBe(a);
		});

		it('returns null when the node has no children', () => {
			expect(child(new FakeElement(), false)).toBeNull();
		});

		it('does not change hydrate_node or modify the DOM', () => {
			const parent = new FakeElement();
			const a = parent.appendChild(new FakeComment());
			const marker = {};
			state.hydrate_node = marker;
			expect(child(parent, true)).toBe(a);
			expect(state.hydrate_node).toBe(marker);
			expect(parent.childNodes.length).toBe(1);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child of hydrate_node and sets it as hydrate_node', () => {
			const parent = new FakeElement();
			const a = parent.appendChild(new FakeElement());
			state.hydrating = true;
			state.hydrate_node = parent;
			expect(child(parent, false)).toBe(a);
			expect(state.hydrate_node).toBe(a);
		});

		it('uses hydrate_node rather than the passed node', () => {
			const hydrateParent = new FakeElement();
			const a = hydrateParent.appendChild(new FakeElement());
			const other = new FakeElement();
			other.appendChild(new FakeElement());
			state.hydrating = true;
			state.hydrate_node = hydrateParent;
			expect(child(other, false)).toBe(a);
		});

		it('creates and appends an empty text node when there is no child', () => {
			const parent = new FakeElement();
			state.hydrating = true;
			state.hydrate_node = parent;
			const result = child(parent, false);
			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.childNodes).toEqual([result]);
			expect(state.hydrate_node).toBe(result);
		});

		it('creates an empty text node when there is no child and is_text is true', () => {
			const parent = new FakeElement();
			state.hydrating = true;
			state.hydrate_node = parent;
			const result = child(parent, true);
			expect(result.nodeType).toBe(3);
			expect(parent.childNodes).toEqual([result]);
			expect(state.hydrate_node).toBe(result);
		});

		it('inserts a text node before a non-text first child when is_text is true', () => {
			const parent = new FakeElement();
			const el = parent.appendChild(new FakeElement());
			state.hydrating = true;
			state.hydrate_node = parent;
			const result = child(parent, true);
			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(result).not.toBe(el);
			expect(parent.childNodes).toEqual([result, el]);
			expect(state.hydrate_node).toBe(result);
		});

		it('returns a non-text first child as is when is_text is false', () => {
			const parent = new FakeElement();
			const c = parent.appendChild(new FakeComment());
			state.hydrating = true;
			state.hydrate_node = parent;
			expect(child(parent, false)).toBe(c);
			expect(parent.childNodes.length).toBe(1);
			expect(state.hydrate_node).toBe(c);
		});

		it('returns an existing text first child without inserting when is_text is true', () => {
			const parent = new FakeElement();
			const t = parent.appendChild(new FakeText('hello'));
			state.hydrating = true;
			state.hydrate_node = parent;
			expect(child(parent, true)).toBe(t);
			expect(parent.childNodes).toEqual([t]);
			expect(t.nodeValue).toBe('hello');
			expect(state.hydrate_node).toBe(t);
		});

		it('merges adjacent text nodes for very long text when is_text is true', () => {
			const parent = new FakeElement();
			const long = 'a'.repeat(65536);
			const t = parent.appendChild(new FakeText(long));
			parent.appendChild(new FakeText('bcd'));
			state.hydrating = true;
			state.hydrate_node = parent;
			const result = child(parent, true);
			expect(result).toBe(t);
			expect(t.nodeValue).toBe(long + 'bcd');
			expect(parent.childNodes).toEqual([t]);
		});

		it('does not merge adjacent text nodes when is_text is false', () => {
			const parent = new FakeElement();
			const long = 'a'.repeat(65536);
			const t = parent.appendChild(new FakeText(long));
			const t2 = parent.appendChild(new FakeText('bcd'));
			state.hydrating = true;
			state.hydrate_node = parent;
			expect(child(parent, false)).toBe(t);
			expect(parent.childNodes).toEqual([t, t2]);
			expect(t.nodeValue).toBe(long);
		});
	});
});
