import * as vscode from "vscode";

import { generateDefaultConfig } from "./config";
import { log, logHistory, showLog } from "./log";
import { EDITOR_VIEW_TYPE, EmulatorPanel, VIEW_TYPE, webviewOptions } from "./webviewPanel";

let current: EmulatorPanel | undefined;

const attach = async (
  panel: vscode.WebviewPanel,
  context: vscode.ExtensionContext
) => {
  const emulator = new EmulatorPanel(panel, context, () => {
    if (current === emulator) {
      current = undefined;
    }
  });
  current = emulator;
  await emulator.init();
  return emulator;
};

const open = async (context: vscode.ExtensionContext) => {
  if (current) {
    current.panel.reveal();
    return current;
  }
  const panel = vscode.window.createWebviewPanel(
    VIEW_TYPE,
    "Arduboy Emulator",
    vscode.ViewColumn.Beside,
    { ...webviewOptions(context), retainContextWhenHidden: true }
  );
  return attach(panel, context);
};

export function activate(context: vscode.ExtensionContext) {
  log(`activated (${context.extension.packageJSON.version})`);
  context.subscriptions.push(
    vscode.commands.registerCommand("arduboy-emulator.openEmulator", async () => {
      await open(context);
    }),

    vscode.commands.registerCommand(
      "arduboy-emulator.openFile",
      async (uri?: vscode.Uri) => {
        const target = uri ?? vscode.window.activeTextEditor?.document.uri;
        if (!target) {
          vscode.window.showErrorMessage("Arduboy Emulator: pick a .hex or .arduboy file");
          return;
        }
        const emulator = await open(context);
        await emulator.openProgram(target);
      }
    ),

    vscode.commands.registerCommand("arduboy-emulator.reload", async () => {
      await current?.load();
    }),

    vscode.commands.registerCommand("arduboy-emulator.showLog", () => showLog()),

    vscode.commands.registerCommand("arduboy-emulator.generateConfig", async () => {
      await generateDefaultConfig();
    }),

    // .arduboy files open in the emulator, as a game of their own: one emulator per file
    vscode.window.registerCustomEditorProvider(
      EDITOR_VIEW_TYPE,
      {
        openCustomDocument: (uri) => ({ uri, dispose: () => {} }),
        resolveCustomEditor: async (document, panel) => {
          log(`opening ${document.uri.fsPath} in its editor`);
          await new EmulatorPanel(panel, context, () => {}, document.uri).init();
        },
      } satisfies vscode.CustomReadonlyEditorProvider,
      {
        webviewOptions: { retainContextWhenHidden: true },
        supportsMultipleEditorsPerDocument: true,
      }
    ),

    vscode.window.registerWebviewPanelSerializer(VIEW_TYPE, {
      async deserializeWebviewPanel(panel: vscode.WebviewPanel) {
        if (current) {
          // only one emulator at a time: the files would go to both
          panel.dispose();
          return;
        }
        await attach(panel, context);
      },
    })
  );

  // for the integration tests
  return { logHistory };
}

export function deactivate() {}
