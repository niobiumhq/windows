import type { ApiError } from "./types";
import { msg, t } from "./i18n";

export const isDesktop = "__TAURI_INTERNALS__" in window;

export function asError(e: unknown): ApiError {
  if (e && typeof e === "object" && "message" in e) {
    const x = e as ApiError;
    return { code: x.code ?? "unknown", message: String(x.message), details: x.details };
  }
  return { code: "unknown", message: typeof e === "string" ? e : t("Something unexpected happened. Please try again.") };
}

/** Calls the core. Shell commands (dialogs, opening folders) use the same door. */
export async function call<T = unknown>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  if (isDesktop) {
    const { invoke } = await import("@tauri-apps/api/core");
    try {
      return await invoke<T>("call", { cmd, args });
    } catch (e) {
      throw asError(e);
    }
  }
  let r: Response;
  try {
    r = await fetch(`/api/${cmd}`, { method: "POST", body: JSON.stringify(args) });
  } catch {
    throw { code: "offline", message: msg("The app's engine isn't answering.") } satisfies ApiError;
  }
  const v = await r.json();
  if (!r.ok) throw asError(v);
  return v as T;
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.cssText = "position:fixed;opacity:0";
    document.body.append(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
}

/** Screenshots are stored in the project for good, so very wide ones are made smaller first. */
async function shrink(f: Blob): Promise<Blob> {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return f;
  const image = await createImageBitmap(f).catch(() => null);
  if (!image || image.width <= 1600) return f;
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = Math.round((image.height * 1600) / image.width);
  c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
  return new Promise((done) => c.toBlob((b) => done(b ?? f), f.type, 0.9));
}

export async function fileToBase64(f: Blob): Promise<string> {
  const small = await shrink(f);
  return new Promise((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result).split(",")[1] ?? "");
    r.onerror = () => fail(asError(t("That file couldn't be read.")));
    r.readAsDataURL(small);
  });
}
