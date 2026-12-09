import { Deck, PresentationTheme } from "@/types/presentation";

export async function downloadDeckExport(
  deck: Deck,
  format: "pdf" | "pptx",
  customTheme?: PresentationTheme
): Promise<void> {
  const res = await fetch(`/api/export/${format}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deck,
      customTheme: customTheme ?? deck.customTheme,
    }),
  });

  if (!res.ok) {
    let message = `Ошибка экспорта ${format.toUpperCase()}`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) message = json.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const safeBase = (deck.title || "presentation")
    .replace(/[\\/:*?"<>|]/g, "_")
    .slice(0, 60);

  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeBase}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
