import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initialStyle = {}) {
	const style = Object.assign({ setProperty: vi.fn() }, initialStyle);
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns a regular style property directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('assigns multiple regular style properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', display: 'block' }, {});
		expect(dom.style.color).toBe('red');
		expect(dom.style.display).toBe('block');
	});

	it('uses style.setProperty for keys starting with "-" (custom properties)', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('passes non-null falsy values like 0 through for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--count': 0 }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--count', 0);
	});

	it('sets a regular property to empty string when the value is null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a regular property to empty string when the value is undefined', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('calls setProperty with empty string for a custom property with null value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('calls setProperty with empty string for a custom property with undefined value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears regular properties removed from the old style object', () => {
		const dom = makeDom({ color: 'red', display: 'block' });
		setProperty(dom, 'style', { display: 'block' }, { color: 'red', display: 'block' });
		expect(dom.style.color).toBe('');
		expect(dom.style.display).toBe('block');
	});

	it('clears custom properties removed from the old style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears all old properties when the new value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', null, { color: 'red', '--y': '2' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--y', '');
	});

	it('does not touch properties whose value is unchanged', () => {
		const dom = makeDom({ color: 'red' });
		dom.style.color = 'green'; // sentinel to detect unwanted reassignment
		setProperty(dom, 'style', { color: 'red', '--x': '1' }, { color: 'red', '--x': '1' });
		expect(dom.style.color).toBe('green');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('updates properties whose value changed', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'blue', '--x': '2' }, { color: 'red', '--x': '1' });
		expect(dom.style.color).toBe('blue');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '2');
	});

	it('handles mixed regular and custom properties in one update', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', '--a': 'b' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--a', 'b');
	});

	it('uses cssText for string values and does not call setStyle paths', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red', undefined);
		expect(dom.style.cssText).toBe('color: red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText when old value was a string and applies new object styles', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red' }, 'display: none');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.color).toBe('red');
	});
});
