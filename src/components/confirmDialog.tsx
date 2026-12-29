import { useEffect, useState } from "react";
import { ConfirmModal } from "./AppModal";

export type ConfirmDialogRequest = {
  title?: string;
  eyebrow?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

type ActiveRequest = Required<Pick<ConfirmDialogRequest, "title" | "message" | "confirmLabel" | "cancelLabel" | "danger">> & {
  eyebrow?: string;
  resolve: (confirmed: boolean) => void;
};

type Listener = (request: ActiveRequest | null) => void;

const listeners = new Set<Listener>();
const queue: ActiveRequest[] = [];
let activeRequest: ActiveRequest | null = null;

function notify() {
  for (const listener of listeners) listener(activeRequest);
}

function advanceQueue() {
  activeRequest = queue.shift() ?? null;
  notify();
}

function inferDefaults(message: string): Pick<ActiveRequest, "title" | "confirmLabel" | "danger"> {
  if (/退出/.test(message)) {
    return { title: "确认退出", confirmLabel: "确认退出", danger: true };
  }
  if (/丢弃/.test(message)) {
    return { title: "确认丢弃", confirmLabel: "确认丢弃", danger: true };
  }
  if (/撤回/.test(message)) {
    return { title: "撤回请求", confirmLabel: "确认撤回", danger: false };
  }
  if (/删除|移除|清除/.test(message)) {
    return { title: "确认删除", confirmLabel: "确认删除", danger: true };
  }
  if (/共享|可见/.test(message)) {
    return { title: "确认共享", confirmLabel: "继续", danger: false };
  }
  return { title: "确认操作", confirmLabel: "确定", danger: false };
}

/**
 * 统一的磨砂玻璃二次确认弹窗，替代全站原生 window.confirm。
 * 未挂载 ConfirmDialogHost 时（如无 UI 单测环境）优雅回退到 window.confirm。
 */
export function confirmAction(input: string | ConfirmDialogRequest): Promise<boolean> {
  const options: ConfirmDialogRequest = typeof input === "string" ? { message: input } : input;
  if (listeners.size === 0) {
    return Promise.resolve(typeof window !== "undefined" ? window.confirm(options.message) : false);
  }
  const defaults = inferDefaults(options.message);
  return new Promise<boolean>((resolve) => {
    const entry: ActiveRequest = {
      title: options.title ?? defaults.title,
      eyebrow: options.eyebrow,
      message: options.message,
      confirmLabel: options.confirmLabel ?? defaults.confirmLabel,
      cancelLabel: options.cancelLabel ?? "取消",
      danger: options.danger ?? defaults.danger,
      resolve
    };
    if (!activeRequest) {
      activeRequest = entry;
      notify();
    } else {
      queue.push(entry);
    }
  });
}

export function ConfirmDialogHost() {
  const [request, setRequest] = useState<ActiveRequest | null>(activeRequest);

  useEffect(() => {
    listeners.add(setRequest);
    setRequest(activeRequest);
    return () => {
      listeners.delete(setRequest);
    };
  }, []);

  if (!request) return null;

  function settle(confirmed: boolean) {
    const current = activeRequest;
    if (!current) return;
    current.resolve(confirmed);
    advanceQueue();
  }

  return (
    <ConfirmModal
      title={request.title}
      eyebrow={request.eyebrow}
      description={request.message}
      confirmLabel={request.confirmLabel}
      cancelLabel={request.cancelLabel}
      danger={request.danger}
      onConfirm={() => settle(true)}
      onClose={() => settle(false)}
    />
  );
}
