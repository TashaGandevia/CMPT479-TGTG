import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component.js', () => ({
	resetRenderCount: vi.fn()
}));

import { _catchError } from '../src/diff/catch-error.js';
import { resetRenderCount } from '../src/component.js';
import {
	COMPONENT_DIRTY,
	COMPONENT_PENDING_ERROR,
	COMPONENT_PROCESSING_EXCEPTION,
	COMPONENT_FORCE
} from '../src/constants.js';

function makeComponent({ ctor, setState, componentDidCatch, bits = 0 } = {}) {
	const c = { _bits: bits };
	if (ctor) c.constructor = ctor;
	if (setState) c.setState = setState;
	if (componentDidCatch) c.componentDidCatch = componentDidCatch;
	return c;
}

function chain(...components) {
	// returns the innermost vnode; components[0] is the closest parent
	let parent = null;
	for (let i = components.length - 1; i >= 0; i--) {
		parent = { _parent: parent, _component: components[i] };
	}
	return { _parent: parent, _component: null };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('throws the original error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		const vnode = { _parent: null };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('throws when parents have no component', () => {
		const err = new Error('boom');
		const vnode = {
			_parent: { _parent: { _parent: null, _component: null }, _component: null }
		};
		let thrown;
		try {
			_catchError(err, vnode, {});
		} catch (e) {
			thrown = e;
		}
		expect(thrown).toBe(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not consider the vnode own component, only parents', () => {
		const err = new Error('boom');
		const didCatch = vi.fn();
		const vnode = {
			_parent: null,
			_component: makeComponent({ componentDidCatch: didCatch })
		};
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(didCatch).not.toHaveBeenCalled();
	});

	it('handles error with getDerivedStateFromError when setState marks component dirty', () => {
		const err = new Error('boom');
		const derived = { error: true };
		const gdsfe = vi.fn(() => derived);
		const comp = makeComponent({
			ctor: { getDerivedStateFromError: gdsfe },
			setState: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			})
		});
		const vnode = chain(comp);

		expect(() => _catchError(err, vnode, {})).not.toThrow();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.setState).toHaveBeenCalledWith(derived);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const comp = makeComponent({
			componentDidCatch: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			})
		});
		const vnode = chain(comp);

		_catchError(err, vnode, {}, info);
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('passes an empty object to componentDidCatch when errorInfo is missing', () => {
		const err = new Error('boom');
		const comp = makeComponent({
			componentDidCatch: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			})
		});
		_catchError(err, chain(comp), {});
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const err = new Error('boom');
		const order = [];
		const comp = makeComponent({
			ctor: {
				getDerivedStateFromError: () => {
					order.push('gdsfe');
					return {};
				}
			},
			setState: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			}),
			componentDidCatch: vi.fn(() => order.push('didCatch'))
		});
		_catchError(err, chain(comp), {});
		expect(order).toEqual(['gdsfe', 'didCatch']);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('continues to the next parent and eventually throws if component is not dirty after handling', () => {
		const err = new Error('boom');
		const comp = makeComponent({
			componentDidCatch: vi.fn() // does not set dirty
		});
		expect(() => _catchError(err, chain(comp), {})).toThrow(err);
		expect(comp.componentDidCatch).toHaveBeenCalled();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const skipped = makeComponent({
			bits: COMPONENT_PROCESSING_EXCEPTION,
			componentDidCatch: vi.fn()
		});
		const handler = makeComponent({
			componentDidCatch: vi.fn(function () {
				handler._bits |= COMPONENT_DIRTY;
			})
		});
		_catchError(err, chain(skipped, handler), {});
		expect(skipped.componentDidCatch).not.toHaveBeenCalled();
		expect(skipped._bits & COMPONENT_FORCE).toBeFalsy();
		expect(handler.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('walks up to the first parent that handles the error and stops there', () => {
		const err = new Error('boom');
		const first = makeComponent({ componentDidCatch: vi.fn() });
		const second = makeComponent({
			componentDidCatch: vi.fn(function () {
				second._bits |= COMPONENT_DIRTY;
			})
		});
		const third = makeComponent({ componentDidCatch: vi.fn() });
		_catchError(err, chain(first, second, third), {});
		expect(first.componentDidCatch).toHaveBeenCalled();
		expect(second.componentDidCatch).toHaveBeenCalled();
		expect(third.componentDidCatch).not.toHaveBeenCalled();
	});

	it('replaces the error with one thrown by a handler and passes it to the next boundary', () => {
		const err = new Error('original');
		const newErr = new Error('from handler');
		const first = makeComponent({
			componentDidCatch: vi.fn(() => {
				throw newErr;
			})
		});
		const second = makeComponent({
			componentDidCatch: vi.fn(function () {
				second._bits |= COMPONENT_DIRTY;
			})
		});
		_catchError(err, chain(first, second), {});
		expect(second.componentDidCatch).toHaveBeenCalledWith(newErr, {});
	});

	it('throws the replaced error if no later boundary handles it', () => {
		const err = new Error('original');
		const newErr = new Error('from handler');
		const comp = makeComponent({
			ctor: {
				getDerivedStateFromError: () => {
					throw newErr;
				}
			},
			setState: vi.fn()
		});
		let thrown;
		try {
			_catchError(err, chain(comp), {});
		} catch (e) {
			thrown = e;
		}
		expect(thrown).toBe(newErr);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores components without error handling methods', () => {
		const err = new Error('boom');
		const comp = makeComponent({ ctor: function Plain() {} });
		expect(() => _catchError(err, chain(comp), {})).toThrow(err);
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});
});
