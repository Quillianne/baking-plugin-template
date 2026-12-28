/**
 * Connects a plugin, or one of its pages, to BakingCore.
 *
 * The same file works in Node.js and in a page. It has no dependency.
 */

import type { CameraView, Command, GameEvent, GameState } from "./rl.js";

export type * from "./rl.js";

const PROTOCOL = 1;

/** Error codes given by BakingCore, found in {@link BakingError.code}. */
export const ErrorCode = {
  InvalidRequest: -32600,
  UnknownMethod: -32601,
  InvalidParams: -32602,
  Internal: -32603,
  /** This page or plugin is not allowed to do this. */
  Forbidden: 1,
  /** The contract is not in the manifest, or has no such item. */
  UnknownItem: 2,
  /** Nobody provides it at the moment. */
  Unavailable: 3,
  /** The other plugin did not answer in time. */
  Timeout: 4,
  /** The value does not match the contract. */
  Contract: 5,
  /** The other plugin answered with an error. */
  Failed: 6,
  /** The game is not connected. */
  NoGame: 7,
} as const;

export class BakingError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
    this.name = "BakingError";
  }
}

export type Role = "logic" | "panel" | "scene";

/** Who called a function. */
export interface Caller {
  plugin: string;
  role: Role;
  /** The plugin whose element made the call, if any. */
  for?: string;
}

/**
 * For a page that shows elements of other plugins: `for` is the plugin whose
 * element needs this. Its manifest is checked instead of the page's own.
 */
export interface ElementOptions {
  for?: string;
}

export interface CallOptions extends ElementOptions {
  /** Ten seconds by default, one minute at most. */
  timeoutMs?: number;
}

/** An entry that a plugin added to an extension point. */
export interface ExtensionEntry<T> {
  plugin: string;
  pluginVersion: string;
  /**
   * Where the files of its `web` folder are, ending with `/`. Changes each time
   * the plugin is loaded, so that modules imported from it are never outdated.
   */
  baseUrl: string;
  entry: T;
}

/** A scene that the user made from one of the plugin's pages. */
export interface Variant {
  /** Up to 64 letters, digits, `-` or `_`. */
  id: string;
  /** Shown to users. */
  title: string;
}

export interface GameOptions {
  /** `active` by default: the game chosen in the app. */
  source?: "active" | "all" | (string & {});
}

export interface StateOptions extends GameOptions {
  /** The most states per second. All of them by default, up to 120. */
  maxRate?: number;
}

/** Stops what the call that returned it had started. */
export type Stop = () => void;

type Json = Record<string, unknown>;
type Handler = (input: never, caller: Caller) => unknown;

interface Packet {
  id?: number | string | null;
  method?: string;
  params?: Json;
  result?: unknown;
  error?: { code: number; message: string };
}

interface Waiting {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
}

/** The parts of Node.js and of browsers used here. */
declare const process:
  | { env: Record<string, string | undefined>; exit(code: number): never }
  | undefined;
declare const location: { hash: string; host: string; reload(): void };
declare function setTimeout(action: () => void, ms: number): unknown;
declare const console: { error(...values: unknown[]): void };
declare class WebSocket {
  constructor(url: string);
  send(text: string): void;
  close(): void;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  onmessage: ((message: { data: unknown }) => void) | null;
}

const env = typeof process === "undefined" ? undefined : process.env;
const isProcess = env?.BAKING_URL !== undefined;

/**
 * Opens the connection. A plugin's process calls it once, sets itself up, then
 * calls {@link Baking.ready}.
 */
export async function connect(): Promise<Baking> {
  if (isProcess) {
    return Baking.open(env?.BAKING_URL ?? "", env?.BAKING_TOKEN ?? "");
  }
  const token = new URLSearchParams(location.hash.slice(1)).get("token") ?? "";
  return Baking.open(`ws://${location.host}/api`, token);
}

declare class URLSearchParams {
  constructor(text: string);
  get(name: string): string | null;
}

export class Baking {
  /** Identifier of this plugin. */
  readonly plugin: string;
  readonly role: Role;
  /** Version of BakingCore. */
  readonly version: string;
  /** For a scene, which one of its variants this is, if it has any. */
  readonly variant: string | undefined;

  readonly #socket: WebSocket;
  readonly #waiting: Map<number, Waiting>;
  readonly #subscriptions = new Map<number, (method: string, params: Json) => void>();
  readonly #handlers = new Map<string, Handler>();
  readonly #stopping: (() => unknown)[] = [];

  private constructor(socket: WebSocket, waiting: Map<number, Waiting>, welcome: Json) {
    this.#socket = socket;
    this.#waiting = waiting;
    this.plugin = welcome.plugin as string;
    this.role = welcome.role as Role;
    this.version = welcome.version as string;
    this.variant = welcome.variant as string | undefined;
  }

  /** Prefer {@link connect}, which finds the address and the token. */
  static async open(url: string, token: string): Promise<Baking> {
    const socket = new WebSocket(url);
    const waiting = new Map<number, Waiting>();
    let baking: Baking | undefined;

    const welcome = await new Promise<Json>((resolve, reject) => {
      const lost = () => reject(new BakingError(ErrorCode.Unavailable, "BakingCore does not answer"));
      waiting.set(0, { resolve: (result) => resolve(result as Json), reject });
      socket.onerror = lost;
      socket.onclose = () => (baking ? baking.#lost(url) : lost());
      socket.onopen = () => {
        const params = { token, protocol: PROTOCOL };
        socket.send(JSON.stringify({ jsonrpc: "2.0", id: 0, method: "hello", params }));
      };
      socket.onmessage = ({ data }) => {
        const packet = JSON.parse(String(data)) as Packet;
        if (packet.method !== undefined) {
          if (baking) {
            void baking.#receive(packet.method, packet);
          }
          return;
        }
        const call = waiting.get(packet.id as number);
        waiting.delete(packet.id as number);
        if (packet.error) {
          call?.reject(new BakingError(packet.error.code, packet.error.message));
        } else {
          call?.resolve(packet.result);
        }
      };
    });
    baking = new Baking(socket, waiting, welcome);
    return baking;
  }

  /**
   * Says that the plugin is set up. Until then, calls to its functions wait. A
   * process that does not call this is stopped after 20 seconds.
   */
  async ready(): Promise<void> {
    await this.request("ready");
  }

  /**
   * Runs when the app asks the plugin to stop. The process ends once it is
   * done, and after three seconds in any case.
   */
  onStop(action: () => unknown): void {
    this.#stopping.push(action);
  }

  readonly game = {
    /** Receives the state of the game, starting with the current one. */
    onState: (
      listener: (state: GameState, source: string) => void,
      { source = "active", maxRate }: StateOptions = {},
    ): Stop =>
      this.#subscribe("game.subscribe", { source, maxRate }, (method, params) => {
        if (method === "game.state") {
          listener(params.state as GameState, params.source as string);
        }
      }),

    /** Receives what happens: goals, saves, the end of the match... */
    onEvent: (
      listener: (event: GameEvent, source: string) => void,
      { source = "active" }: GameOptions = {},
    ): Stop =>
      this.#subscribe("game.subscribe", { source, maxRate: 0 }, (method, params) => {
        if (method === "game.event") {
          listener(params.event as GameEvent, params.source as string);
        }
      }),

    /** Receives the messages exactly as the game sent them. */
    onRaw: (
      listener: (event: string, data: unknown, source: string) => void,
      { source = "active" }: GameOptions = {},
    ): Stop =>
      this.#subscribe("game.subscribe", { source, maxRate: 0, raw: true }, (method, params) => {
        if (method === "game.raw") {
          listener(params.event as string, params.data, params.source as string);
        }
      }),

    /**
     * Sends a command to the game. The game gives no answer: success means that
     * the command was sent, not that it was obeyed.
     */
    send: async (command: Command, source?: string): Promise<void> => {
      await this.request("game.send", { command, source });
    },
    pause: (): Promise<void> =>
      this.game.send({ Command: "SetMatchPaused", Data: { bPaused: true } }),
    resume: (): Promise<void> =>
      this.game.send({ Command: "SetMatchPaused", Data: { bPaused: false } }),
    showHud: (visible: boolean): Promise<void> =>
      this.game.send({ Command: "SetHUDVisibility", Data: { bVisible: visible } }),
    /** Follows the ball, or a player by their `shortcut`. */
    camera: (focus?: "ball" | number, view?: CameraView): Promise<void> =>
      this.game.send({
        Command: "ChangePOV",
        Data: {
          ...(focus !== undefined && { Focus: focus === "ball" ? "Ball" : String(focus) }),
          ...(view !== undefined && { Perspective: view }),
        },
      }),
  };

  /** Publishes a value of a contract that this plugin provides. */
  async publish(item: string, value: unknown): Promise<void> {
    await this.request("data.publish", { item, value });
  }

  /** Receives a published value, starting with the last one if there is one. */
  watch<T = unknown>(
    item: string,
    listener: (value: T) => void,
    options: ElementOptions = {},
  ): Stop {
    return this.#subscribe("data.subscribe", { item, for: options.for }, (_, params) =>
      listener(params.value as T),
    );
  }

  /** Calls a function of another plugin. */
  async call<T = unknown>(item: string, input?: unknown, options: CallOptions = {}): Promise<T> {
    const { timeoutMs, for: plugin } = options;
    return (await this.request("functions.call", { item, input, timeoutMs, for: plugin })) as T;
  }

  /** Answers calls to a function of a contract that this plugin provides. */
  handle<I = unknown>(item: string, handler: (input: I, caller: Caller) => unknown): void {
    this.#handlers.set(item, handler as Handler);
  }

  /** Receives the entries that plugins added to a place, at each change. */
  extensions<T = unknown>(
    point: string,
    listener: (entries: ExtensionEntry<T>[]) => void,
  ): Stop {
    return this.#subscribe("extensions.subscribe", { point }, (_, params) =>
      listener(params.entries as ExtensionEntry<T>[]),
    );
  }

  /** The addresses of this plugin's scenes. */
  readonly pages = {
    /**
     * Replaces the list of scenes that the user made from a page. The app keeps
     * it and offers each one for OBS. Those that stay in the list keep their
     * address, and those that leave it are closed.
     */
    setVariants: async (page: string, variants: Variant[]): Promise<void> => {
      await this.request("pages.setVariants", { page, variants });
    },
    /** The full address, to open in OBS or in an `iframe`. It stays the same. */
    address: async (page: string, variant?: string): Promise<string> =>
      (await this.request("pages.address", { page, variant })) as string,
    /** Gives a new address and closes the old one, in case it was seen on stream. */
    renewAddress: async (page: string, variant?: string): Promise<string> =>
      (await this.request("pages.renewAddress", { page, variant })) as string,
  };

  /** Values kept for this plugin between two launches. */
  readonly storage = {
    /** Gives `null` when there is nothing. */
    get: async <T = unknown>(key: string): Promise<T | null> =>
      (await this.request("storage.get", { key })) as T | null,
    set: async (key: string, value: unknown): Promise<void> => {
      await this.request("storage.set", { key, value });
    },
    delete: async (key: string): Promise<boolean> =>
      (await this.request("storage.delete", { key })) as boolean,
    keys: async (prefix = ""): Promise<string[]> =>
      (await this.request("storage.keys", { prefix })) as string[],
  };

  /** Writes to the app's log. */
  readonly log = {
    debug: (message: string): void => this.#log("debug", message),
    info: (message: string): void => this.#log("info", message),
    warn: (message: string): void => this.#log("warn", message),
    error: (message: string): void => this.#log("error", message),
  };

  /** Calls a method of the protocol, for what has no function here. */
  request(method: string, params: Json = {}): Promise<unknown> {
    return new Promise((resolve, reject) => this.#request(method, params, { resolve, reject }));
  }

  #nextId = 1;

  #request(method: string, params: Json, waiting: Waiting): void {
    const id = this.#nextId++;
    this.#waiting.set(id, waiting);
    this.#send({ id, method, params });
  }

  #send(packet: Packet): void {
    this.#socket.send(JSON.stringify({ jsonrpc: "2.0", ...packet }));
  }

  #log(level: string, message: string): void {
    this.#send({ method: "log", params: { level, message } });
  }

  #subscribe(
    method: string,
    params: Json,
    listener: (method: string, params: Json) => void,
  ): Stop {
    let stopped = false;
    let subscription: number | undefined;
    const end = () => {
      if (subscription !== undefined) {
        this.#subscriptions.delete(subscription);
        this.#send({ method: "unsubscribe", params: { subscription } });
      }
    };
    // Not a promise: several messages can be read in a row, and the first update
    // would then come before the promise is settled.
    this.#request(method, params, {
      resolve: (result) => {
        subscription = (result as { subscription: number }).subscription;
        if (stopped) {
          end();
        } else {
          this.#subscriptions.set(subscription, listener);
        }
      },
      reject: (error) => {
        console.error(error);
        this.log.error(`${method}: ${error.message}`);
      },
    });
    return () => {
      if (!stopped) {
        stopped = true;
        end();
      }
    };
  }

  async #receive(method: string, { id, params = {} }: Packet): Promise<void> {
    if (method === "functions.invoke") {
      const answer = await this.#invoke(params);
      this.#send({ id, ...answer });
    } else if (method === "stop") {
      await this.#stop();
    } else if (method === "reload" && !isProcess) {
      location.reload();
    } else {
      this.#subscriptions.get(params.subscription as number)?.(method, params);
    }
  }

  async #invoke(params: Json): Promise<Packet> {
    const handler = this.#handlers.get(params.item as string);
    if (!handler) {
      const message = `${this.plugin} has no handler for ${String(params.item)}`;
      return { error: { code: ErrorCode.UnknownMethod, message } };
    }
    try {
      const result = await handler(params.input as never, params.caller as Caller);
      return { result: result ?? null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log.error(`${String(params.item)}: ${message}`);
      return { error: { code: ErrorCode.Internal, message } };
    }
  }

  async #stop(): Promise<void> {
    for (const action of this.#stopping) {
      try {
        await action();
      } catch (error) {
        console.error(error);
      }
    }
    if (isProcess) {
      process?.exit(0);
    }
  }

  #lost(url: string): void {
    for (const call of this.#waiting.values()) {
      call.reject(new BakingError(ErrorCode.Unavailable, "BakingCore is gone"));
    }
    this.#waiting.clear();
    if (isProcess) {
      // The app closed without a word: no reason to outlive it.
      void this.#stop();
    } else {
      reloadWhenBack(url);
    }
  }
}

/** Loads the page again once the app is back, so that OBS needs no help. */
function reloadWhenBack(url: string): void {
  const retry = () => void setTimeout(() => reloadWhenBack(url), 2000);
  const socket = new WebSocket(url);
  socket.onopen = () => {
    socket.onclose = null;
    socket.close();
    location.reload();
  };
  socket.onclose = retry;
}
