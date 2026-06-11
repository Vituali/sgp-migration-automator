export function select2SetValue(selector: string, value: string) {
  const event = new CustomEvent("SGP_SELECT2_SET_VALUE", {
    detail: { selector, value },
  });
  window.dispatchEvent(event);
}

export function select2SetByText(selector: string, text: string) {
  const event = new CustomEvent("SGP_SELECT2_SET_BY_TEXT", {
    detail: { selector, text },
  });
  window.dispatchEvent(event);
}
