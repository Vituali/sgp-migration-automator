export function checkIfHasOpticsPower(bodyText: string): boolean {
  const lowText = bodyText.toLowerCase();

  if (lowText.includes("compld")) return true;

  const lines = lowText.split("\n");
  for (const line of lines) {
    if (/\d+\/\d+\/\d+\/\d+(\/\d+)?/.test(line)) {
      if (/-\d+(\.\d+)?/.test(line)) {
        return true;
      }
      const columns = line
        .split(/[|\s]+/)
        .map((c) => c.trim())
        .filter(Boolean);
      if (columns.length >= 6) {
        if (columns[1] === "no" && columns[5] === "no") {
          return true;
        }
      }
    }
  }
  return false;
}
