import { defineConfig } from '@vscode/test-cli';

// ARDUBOY_TEST_WORKSPACE: a game's folder (with arduboy.ini), ARDUBOY_TEST_FILE: a .arduboy
export default defineConfig({
	files: 'out/test/**/*.test.js',
	workspaceFolder: process.env.ARDUBOY_TEST_WORKSPACE,
	mocha: { timeout: 60000 },
});
