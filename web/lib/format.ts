export function size(bytes: number) {
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) {
    bytes /= 1024;
    i++;
  }
  return `${i ? bytes.toFixed(1) : bytes} ${units[i]}`;
}

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export const when = (value: string | number | Date) => dateTime.format(new Date(value));
export const day = (value: string | number | Date) => date.format(new Date(value));
export const short = (hash: string) => (hash.length > 18 ? `${hash.slice(0, 9)}…${hash.slice(-6)}` : hash);
export const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
