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

function makeComponent({ ctor = {}, didCatch, markDirty = true } = {}) {
	const component = {
		_bits: 0,
		constructor: ctor,
		setState: vi.fn(() => {
			if (markDirty) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (didCatch) component.componentDidCatch = didCatch;
	return component;
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('throws the original error when there are no parents', () => {
		const err = new Error('boom');
		const vnode = { _parent: null };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('throws when no ancestor has a component', () => {
		const err = new Error('boom');
		const root = { _parent: null };
		const mid = { _parent: root };
		const vnode = { _parent: mid };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not consult the component of the vnode itself, only parents', () => {
		const err = new Error('boom');
		const own = makeComponent({
			ctor: { getDerivedStateFromError: vi.fn(() => ({})) }
		});
		const vnode = { _parent: null, _component: own };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(own.setState).not.toHaveBeenCalled();
		expect(own._bits).toBe(0);
	});

	it('handles error with getDerivedStateFromError', () => {
		const err = new Error('boom');
		const state = { failed: true };
		const gdsfe = vi.fn(() => state);
		const boundary = makeComponent({ ctor: { getDerivedStateFromError: gdsfe } });
		const parent = { _parent: null, _component: boundary };
		const vnode = { _parent: parent };

		const result = _catchError(err, vnode, {});

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(boundary.setState).toHaveBeenCalledWith(state);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const boundary = makeComponent({
			didCatch: vi.fn(function () {
				boundary._bits |= COMPONENT_DIRTY;
			})
		});
		const vnode = { _parent: { _parent: null, _component: boundary } };

		expect(() => _catchError(err, vnode, {}, info)).not.toThrow();
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('defaults errorInfo to an empty object', () => {
		const err = new Error('boom');
		const boundary = makeComponent({
			didCatch: vi.fn(function () {
				boundary._bits |= COMPONENT_DIRTY;
			})
		});
		const vnode = { _parent: { _parent: null, _component: boundary } };

		_catchError(err, vnode, {});
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when present', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ e: 1 }));
		const boundary = makeComponent({
			ctor: { getDerivedStateFromError: gdsfe },
			didCatch: vi.fn()
		});
		const vnode = { _parent: { _parent: null, _component: boundary } };

		_catchError(err, vnode, {});
		expect(gdsfe).toHaveBeenCalledTimes(1);
		expect(boundary.setState).toHaveBeenCalledTimes(1);
		expect(boundary.componentDidCatch).toHaveBeenCalledTimes(1);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('does not treat the error as handled if the component is not dirty, and rethrows', () => {
		const err = new Error('boom');
		const boundary = makeComponent({
			ctor: { getDerivedStateFromError: () => ({}) },
			markDirty: false
		});
		const vnode = { _parent: { _parent: null, _component: boundary } };

		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		// Force bit is set even if not handled
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores components without error handling methods', () => {
		const err = new Error('boom');
		const plain = makeComponent();
		const vnode = { _parent: { _parent: null, _component: plain } };

		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(plain.setState).not.toHaveBeenCalled();
		expect(plain._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const busy = makeComponent({ ctor: { getDerivedStateFromError: gdsfe } });
		busy._bits |= COMPONENT_PROCESSING_EXCEPTION;
		const vnode = { _parent: { _parent: null, _component: busy } };

		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(busy.setState).not.toHaveBeenCalled();
		expect(busy._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('walks up to the nearest ancestor boundary that handles the error', () => {
		const err = new Error('boom');
		const inner = makeComponent();
		const outer = makeComponent({
			ctor: { getDerivedStateFromError: vi.fn(() => ({ x: 1 })) }
		});
		const outerVNode = { _parent: null, _component: outer };
		const innerVNode = { _parent: outerVNode, _component: inner };
		const vnode = { _parent: innerVNode };

		expect(() => _catchError(err, vnode, {})).not.toThrow();
		expect(outer.setState).toHaveBeenCalledWith({ x: 1 });
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('stops at the first handling boundary and does not call outer ones', () => {
		const err = new Error('boom');
		const innerG = vi.fn(() => ({}));
		const outerG = vi.fn(() => ({}));
		const inner = makeComponent({ ctor: { getDerivedStateFromError: innerG } });
		const outer = makeComponent({ ctor: { getDerivedStateFromError: outerG } });
		const outerVNode = { _parent: null, _component: outer };
		const innerVNode = { _parent: outerVNode, _component: inner };

		_catchError(err, { _parent: innerVNode }, {});
		expect(innerG).toHaveBeenCalledTimes(1);
		expect(outerG).not.toHaveBeenCalled();
	});

	it('passes a new error to the next boundary if a boundary throws', () => {
		const err = new Error('original');
		const newErr = new Error('from boundary');
		const inner = makeComponent({
			ctor: {
				getDerivedStateFromError: () => {
					throw newErr;
				}
			}
		});
		const outerG = vi.fn(() => ({}));
		const outer = makeComponent({ ctor: { getDerivedStateFromError: outerG } });
		const outerVNode = { _parent: null, _component: outer };
		const innerVNode = { _parent: outerVNode, _component: inner };

		_catchError(err, { _parent: innerVNode }, {});
		expect(outerG).toHaveBeenCalledWith(newErr);
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('throws the error thrown by a boundary when no other boundary handles it', () => {
		const err = new Error('original');
		const newErr = new Error('from boundary');
		const inner = makeComponent({
			didCatch: () => {
				throw newErr;
			}
		});
		const vnode = { _parent: { _parent: null, _component: inner } };

		expect(() => _catchError(err, vnode, {})).toThrow(newErr);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});
});
