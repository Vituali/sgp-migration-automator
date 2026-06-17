import { SELECTORS } from "../../../lib/selectors";

export function getCurrentLoginFromPage(): string {
  return (
    (
      document.querySelector(SELECTORS.origem.login) as HTMLElement
    )?.innerText.trim() || ""
  );
}

export function detectLoginChange(
  currentLoginOnPage: string,
  expectedAlteredLogin: string
): boolean {
  return (
    currentLoginOnPage === expectedAlteredLogin &&
    expectedAlteredLogin.length > 3
  );
}

export function detectOnuEditDone(
  onuLogin: string,
  wifiPassword: string,
  onuPassword: string
): boolean {
  return !!(onuLogin || wifiPassword || onuPassword);
}
