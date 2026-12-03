// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({ hydrating: false, node: null }));

vi.mock('../packages/svelte/src/internal/client/dom/hydration.js', async (importOriginal) => {
	const actual = await importOriginal();
	return {
		...actual,
		get hydrating() {
			return state.hydrating;
		},
		get hydrate_node() {
			return state.node;
		},
		set_hydrate_node: vi.fn((n) => {
			state.node = n;
		})
	};
});

import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';
import { set_hydrate_node } from '../packages/svelte/src/internal/client/dom/hydration.js';

describe('child', () => {
	beforeAll(() => {
		init_operations();
	});

	beforeEach(() => {
		state.hydrating = false;
		state.node = null;
		set_hydrate_node.mockClear();
	});

	it('returns the first child when not hydrating', () => {
		const p = document.createElement('p');
		const span = document.createElement('span');
		p.appendChild(span);
		p.appendChild(document.createElement('b'));

		expect(child(p, false)).toBe(span);
		expect(set_hydrate_node).not.toHaveBeenCalled();
	});

	it('returns null when not hydrating and node has no children', () => {
		const p = document.createElement('p');
		expect(child(p, false)).toBeNull();
		expect(p.childNodes.length).toBe(0);
		expect(set_hydrate_node).not.toHaveBeenCalled();
	});

	it('when hydrating, returns first child of hydrate_node and sets it as hydrate_node', () => {
		const div = document.createElement('div');
		const span = document.createElement('span');
		div.appendChild(span);
		state.hydrating = true;
		state.node = div;

		const result = child(div, false);

		expect(result).toBe(span);
		expect(set_hydrate_node).toHaveBeenCalledWith(span);
		expect(state.node).toBe(span);
		expect(div.childNodes.length).toBe(1);
	});

	it('when hydrating and there is no child, appends an empty text node', () => {
		const p = document.createElement('p');
		state.hydrating = true;
		state.node = p;

		const result = child(p, false);

		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(p.firstChild).toBe(result);
		expect(p.childNodes.length).toBe(1);
		expect(state.node).toBe(result);
		expect(set_hydrate_node).toHaveBeenCalledWith(result);
	});

	it('when hydrating with is_text and no child, appends an empty text node', () => {
		const p = document.createElement('p');
		state.hydrating = true;
		state.node = p;

		const result = child(p, true);

		expect(result.nodeType).toBe(3);
		expect(p.firstChild).toBe(result);
		expect(state.node).toBe(result);
	});

	it('when hydrating with is_text and first child is not a text node, inserts a text node before it', () => {
		const div = document.createElement('div');
		const span = document.createElement('span');
		div.appendChild(span);
		state.hydrating = true;
		state.node = div;

		const result = child(div, true);

		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(div.firstChild).toBe(result);
		expect(result.nextSibling).toBe(span);
		expect(state.node).toBe(result);
		expect(set_hydrate_node).toHaveBeenCalledWith(result);
	});

	it('when hydrating with is_text and first child is a text node, returns it', () => {
		const div = document.createElement('div');
		const text = document.createTextNode('hello');
		div.appendChild(text);
		state.hydrating = true;
		state.node = div;

		const result = child(div, true);

		expect(result).toBe(text);
		expect(result.nodeValue).toBe('hello');
		expect(state.node).toBe(text);
		expect(set_hydrate_node).toHaveBeenCalledWith(text);
	});

	it('when hydrating with is_text false and first child is a text node, returns it unchanged', () => {
		const div = document.createElement('div');
		const text = document.createTextNode('abc');
		div.appendChild(text);
		state.hydrating = true;
		state.node = div;

		const result = child(div, false);

		expect(result).toBe(text);
		expect(div.childNodes.length).toBe(1);
		expect(state.node).toBe(text);
	});
});
