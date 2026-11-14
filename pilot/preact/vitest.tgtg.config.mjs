// Minimal Vitest config for the pilot: runs only the TGTG test files, in Node.
export default {
	test: {
		include: ["tgtg-tests/**/*.test.js"],
		environment: "node",
	},
};
