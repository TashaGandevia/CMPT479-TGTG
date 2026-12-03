import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initial = {}) {
	const style = Object.assign({}, initial);
	style.setProperty = vi.fn();
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns a regular style property directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red' }, null);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('assigns multiple regular properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', display: 'block' }, {});
		expect(dom.style.color).toBe('red');
		expect(dom.style.display).toBe('block');
	});

	it('uses style.setProperty for custom properties (keys starting with "-")', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, null);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses style.setProperty for keys starting with a single dash', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-foo': 'bar' }, null);
		expect(dom.style.setProperty).toHaveBeenCalledWith('-webkit-foo', 'bar');
	});

	it('sets a custom property to empty string when new value is null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('sets a custom property to empty string when new value is undefined', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears a regular property when new value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('clears a regular property when new value is undefined', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears removed regular and custom properties from the old style', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', {}, { color: 'red', '--x': '1' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears all old properties when new value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', null, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('does not touch properties whose value is unchanged', () => {
		const dom = makeDom({ color: 'red' });
		dom.style.color = 'green'; // sentinel to detect unwanted overwrite
		setProperty(
			dom,
			'style',
			{ color: 'red', '--x': '1' },
			{ color: 'red', '--x': '1' }
		);
		expect(dom.style.color).toBe('green');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('updates a property whose value changed', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: 'blue' }, { color: 'red' });
		expect(dom.style.color).toBe('blue');
	});

	it('keeps empty string value as empty string for regular property', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: '' }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('passes empty string for custom property with empty string value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': '' }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('uses cssText when value is a string and does not call setStyle', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red;', null);
		expect(dom.style.cssText).toBe('color: red;');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText when old value was a string and new is an object', () => {
		const dom = makeDom();
		dom.style.cssText = 'color: red;';
		setProperty(dom, 'style', { display: 'none' }, 'color: red;');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.display).toBe('none');
	});
});
