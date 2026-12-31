import * as vscode from "vscode";

let channel: vscode.OutputChannel | undefined;
const history: string[] = [];

/** A line in the "Arduboy Emulator" output channel. */
export const log = (message: string) => {
  channel ??= vscode.window.createOutputChannel("Arduboy Emulator");
  const line = `[${new Date().toISOString().slice(11, 23)}] ${message}`;
  channel.appendLine(line);
  history.push(message);
  if (history.length > 500) {
    history.shift();
  }
};

/** What was logged so far (for the integration tests). */
export const logHistory = () => [...history];

export const showLog = () => channel?.show(true);
