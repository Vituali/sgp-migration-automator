export async function waitForElement(
  selector: string,
  timeout = 5000
): Promise<HTMLElement | null> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = document.querySelector(selector);
    if (el) return el as HTMLElement;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

export async function waitForText(
  selector: string,
  text: string,
  timeout = 5000,
  strict = false
): Promise<HTMLElement | null> {
  const start = Date.now();
  const checkText = text.toLowerCase();
  const escapedText = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\b${escapedText}\\b`, "i");

  while (Date.now() - start < timeout) {
    const elements = document.querySelectorAll(selector);
    const target = Array.from(elements).find((el) => {
      const t = el.textContent?.toLowerCase() || "";
      return strict ? regex.test(t) : t.includes(checkText);
    });
    if (target) return target as HTMLElement;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}
