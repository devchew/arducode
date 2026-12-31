import * as assert from "assert";
import * as vscode from "vscode";

type Api = { logHistory: () => string[] };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const waitFor = async (check: () => boolean, ms: number) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) {
      return true;
    }
    await sleep(200);
  }
  return false;
};

const api = async () => {
  const extension = vscode.extensions.getExtension<Api>("devchew.arduboy-emulator");
  assert.ok(extension, "extension not found");
  return extension.isActive ? extension.exports : await extension.activate();
};

/** Waits for the emulator's next "loaded ..." line and checks that no file came through empty. */
const expectLoaded = async (emulator: Api, after: number, expected: RegExp) => {
  const lines = () => emulator.logHistory().slice(after);
  const ok = await waitFor(() => lines().some((l) => l.startsWith("loaded ")), 30000);
  console.log(lines().join("\n"));
  assert.ok(ok, "the emulator did not report loading the game");
  assert.match(lines().find((l) => l.startsWith("loaded "))!, expected);
};

suite("Arduboy Emulator", () => {
  test("a .arduboy opens in the emulator, with its data", async function () {
    const file = process.env.ARDUBOY_TEST_FILE;
    if (!file) {
      this.skip();
    }
    const emulator = await api();
    const before = emulator.logHistory().length;
    await vscode.commands.executeCommand("vscode.open", vscode.Uri.file(file!));
    await expectLoaded(emulator, before, /^loaded [^ ]+\.arduboy \([1-9]\d* B\)$/);
    await vscode.commands.executeCommand("workbench.action.closeAllEditors");
  });

  test("the emulator panel runs the game from arduboy.ini", async function () {
    if (!process.env.ARDUBOY_TEST_WORKSPACE) {
      this.skip();
    }
    const emulator = await api();
    const before = emulator.logHistory().length;
    await vscode.commands.executeCommand("arduboy-emulator.openEmulator");
    await expectLoaded(emulator, before, /^loaded [^ ]+\.(hex|arduboy) \([1-9]\d* B\)/);
  });

  for (const [what, env, expected] of [
    [".arduboy", "ARDUBOY_TEST_FILE", /^loaded [^ ]+\.arduboy \([1-9]\d* B\)$/],
    // an FX game: its fxdata.bin (next to it) has to come along
    [".hex", "ARDUBOY_TEST_HEX", /^loaded [^ ]+\.hex \([1-9]\d* B\), fxdata\.bin \([1-9]\d* B\)/],
  ] as const) {
    for (const panelOpen of [false, true]) {
      test(`"Open in Arduboy Emulator" on a ${what} runs that file (panel ${panelOpen ? "already open" : "closed"})`, async function () {
        const file = process.env[env];
        if (!file) {
          this.skip();
        }
        const emulator = await api();
        await vscode.commands.executeCommand("workbench.action.closeAllEditors");
        if (panelOpen) {
          const opened = emulator.logHistory().length;
          await vscode.commands.executeCommand("arduboy-emulator.openEmulator");
          await waitFor(() => emulator.logHistory().slice(opened).some((l) => l.startsWith("loaded ")), 30000);
        }
        const before = emulator.logHistory().length;
        await vscode.commands.executeCommand("arduboy-emulator.openFile", vscode.Uri.file(file!));
        await expectLoaded(emulator, before, expected);
      });
    }
  }
});
