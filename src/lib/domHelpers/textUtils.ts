export const normalizeStr = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export const getTextDeep = (root: Node): string => {
  let text = "";
  if (root.nodeType === Node.TEXT_NODE) return root.textContent || "";
  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as HTMLElement;
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return "";
    text +=
      " " + (el.innerText || "") + " " + ((el as HTMLInputElement).value || "");
    if (el.shadowRoot) text += " " + getTextDeep(el.shadowRoot);
  }
  for (const child of Array.from(root.childNodes)) {
    text += " " + getTextDeep(child);
  }
  return text;
};
