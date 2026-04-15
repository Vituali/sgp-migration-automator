export function waitFor(
  selector: string, 
  timeout = 10000,
  interval = 200
): Promise<Element> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      const el = document.querySelector(selector);
      if (el) return resolve(el);
      if (Date.now() - start > timeout) return reject(new Error(`Timeout: ${selector}`));
      setTimeout(check, interval);
    };
    check();
  });
}

export function waitForText(
  selector: string,
  text: string,
  timeout = 10000
): Promise<Element> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      const elements = Array.from(document.querySelectorAll(selector));
      const el = elements.find(e => e.textContent?.toLowerCase().includes(text.toLowerCase()));
      if (el) return resolve(el);
      if (Date.now() - start > timeout) return reject(new Error(`Timeout: ${selector} with text ${text}`));
      setTimeout(check, 200);
    };
    check();
  });
}
