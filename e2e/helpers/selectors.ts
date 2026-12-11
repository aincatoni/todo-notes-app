export function byTestId(id: string): string {
  if (driver.isAndroid) {
    const escaped = id.replaceAll('.', '[.]');
    return `android=new UiSelector().resourceIdMatches("^(com[.]ipss[.]todonotesapp:id/)?${escaped}$")`;
  }
  return `~${id}`;
}
