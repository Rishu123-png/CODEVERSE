import { expect, type Page } from '@playwright/test';
/** Exercise the real M3 launch menu; never bypass the UI with test-only flags. */
export async function enterCity(page: Page) {
  await expect(page.locator('main')).toHaveAttribute('data-phase', 'ready', {
    timeout: 240000,
  });
  const menu = page.getByRole('navigation', { name: 'Main menu', exact: true });
  if (await menu.isVisible())
    await menu.getByRole('button', { name: /^(Play|Continue)$/ }).click();
  const home = page.getByRole('dialog', { name: 'Character home' });
  if (await home.isVisible())
    await home
      .getByRole('button', { name: /Enter city|Save & return/ })
      .click();
}
