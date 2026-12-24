interface Sender {
  frameId?: number;
  tab?: { id: number };
  url?: string;
}
interface Message {
  op: string;
  tab?: number;
  data?: unknown;
}
declare const chrome: {
  runtime: {
    sendMessage: (msg: Message) => Promise<{ active?: number; error?: string }>;
    getURL: (s: string) => string;
    onMessage: {
      addListener: (
        fn: (
          m: Message,
          s: Sender,
          reply: (x: unknown) => void,
        ) => boolean | void,
      ) => void;
    };
  };
  storage: {
    session: {
      get: (
        k: string,
      ) => Promise<{ active?: { tab: number; id: string; origin: string } }>;
      set: (x: object) => Promise<void>;
      remove: (k: string) => Promise<void>;
    };
  };
  action: { setBadgeText: (o: { text: string }) => Promise<void> };
  scripting: { executeScript: (o: object) => Promise<{ result?: unknown }[]> };
  tabs: {
    query: (
      q: object,
    ) => Promise<{ id: number; windowId: number; url?: string }[]>;
    get: (
      id: number,
    ) => Promise<{ windowId: number; url?: string; active: boolean }>;
    create: (o: object) => Promise<unknown>;
    sendMessage: (tab: number, m: Message) => Promise<unknown>;
    captureVisibleTab: (win: number, o: object) => Promise<string>;
    onRemoved: { addListener: (fn: (id: number) => void) => void };
    onUpdated: {
      addListener: (
        fn: (id: number, change: { status?: string }) => void,
      ) => void;
    };
  };
};
