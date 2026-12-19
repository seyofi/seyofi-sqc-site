import { all, write } from "./store";

export interface StorageRef { path: string }
export const getStorage = () => ({});
export const connectStorageEmulator = () => {};
export const ref = (_s: unknown, path: string): StorageRef => ({ path });

/** Demo photos ship with the page; uploaded ones are shrunk and kept as data URLs. */
export async function getDownloadURL(r: StorageRef): Promise<string> {
  const m = r.path.match(/\/ph-(\d)$/);
  if (m) return `photos/demo-${m[1]}.jpg`;
  const f = all("_files")[r.path] as { url: string } | undefined;
  if (!f) throw new Error("storage/object-not-found");
  return f.url;
}

export async function uploadBytes(r: StorageRef, blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, 1024 / bmp.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  write("_files", r.path, { url: canvas.toDataURL("image/jpeg", 0.6) });
  return { ref: r };
}
