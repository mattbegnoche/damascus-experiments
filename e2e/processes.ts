import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

/** How much of a command's output to keep for error messages. */
const OUTPUT_LIMIT = 8_000;
const POLL_MS = 250;
const READY_TIMEOUT_MS = 90_000;
const STOP_GRACE_MS = 5_000;

export interface CommandOptions {
  readonly cwd: string;
  readonly env?: Readonly<Record<string, string>>;
}

export interface ServeOptions extends CommandOptions {
  /** A URL that answers once the server is ready. */
  readonly readyUrl: string;
}

export interface Service {
  readonly stop: () => Promise<void>;
}

interface Launched {
  readonly child: ChildProcess;
  readonly output: () => string;
}

/** Starts a command in its own process group, so stopping it stops what it started too. */
function launch(command: string, args: readonly string[], options: CommandOptions): Launched {
  const child = spawn(command, args, {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  let output = '';
  const keep = (chunk: Buffer): void => {
    output = `${output}${chunk.toString()}`.slice(-OUTPUT_LIMIT);
  };
  child.stdout?.on('data', keep);
  child.stderr?.on('data', keep);
  return { child, output: () => output };
}

function describe(command: string, args: readonly string[]): string {
  return [command, ...args].join(' ');
}

/** Runs a command to the end. Throws with its output when it fails. */
export async function run(
  command: string,
  args: readonly string[],
  options: CommandOptions,
): Promise<void> {
  const { child, output } = launch(command, args, options);
  const code = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (code !== 0) {
    throw new Error(`${describe(command, args)} exited with ${code}:\n${output()}`);
  }
}

async function waitUntilAnswering(url: string): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const answered = await fetch(url, { signal: AbortSignal.timeout(2_000) }).then(
      (response) => response.status < 500,
      () => false, // Not listening yet.
    );
    if (answered) {
      return;
    }
    await sleep(POLL_MS);
  }
  throw new Error(`${url} did not answer within ${READY_TIMEOUT_MS / 1000} s`);
}

async function stop(child: ChildProcess): Promise<void> {
  const { pid } = child;
  if (pid === undefined || child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  const signal = (name: NodeJS.Signals): void => {
    try {
      process.kill(-pid, name);
    } catch {
      // The process group is already gone.
    }
  };
  signal('SIGTERM');
  const timer = setTimeout(() => signal('SIGKILL'), STOP_GRACE_MS);
  await exited;
  clearTimeout(timer);
}

/** Starts a server and waits until it answers. Throws with its output if it exits first. */
export async function serve(
  command: string,
  args: readonly string[],
  options: ServeOptions,
): Promise<Service> {
  const { child, output } = launch(command, args, options);
  const exited = new Promise<never>((_, reject) => {
    child.once('exit', (code) => {
      reject(new Error(`${describe(command, args)} exited with ${code}:\n${output()}`));
    });
  });
  // Only a failure while starting matters; a later exit is the teardown.
  exited.catch(() => undefined);
  try {
    await Promise.race([waitUntilAnswering(options.readyUrl), exited]);
  } catch (error) {
    await stop(child);
    throw error;
  }
  return { stop: () => stop(child) };
}
