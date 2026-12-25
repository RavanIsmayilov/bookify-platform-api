import { expect, test } from '@playwright/test';

test('every page fits the screen', async ({ page }) => {
  for (const path of ['/', '/bookings', '/customers', '/team', '/reports']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('the clinic adds a booking for a customer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'New booking' }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('region', { name: 'Free times' })
    .getByRole('button', { name: /^\d\d:\d\d$/ })
    .first()
    .click();
  await dialog.getByRole('button', { name: 'Anar Mustafayev' }).click();
  await dialog.getByRole('button', { name: 'Save booking' }).click();
  await expect(dialog).toBeHidden();
});

test('an unconfirmed booking is confirmed, then cancelled', async ({ page }) => {
  await page.goto('/bookings?view=PENDING');
  await page.getByRole('main').getByRole('listitem').first().getByRole('button').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(dialog.getByRole('button', { name: 'Mark as arrived' })).toBeVisible();

  await dialog.getByRole('button', { name: 'Cancel booking' }).click();
  await dialog.getByLabel('Reason').fill('Customer is ill');
  await dialog.getByRole('button', { name: 'Cancel booking' }).click();
  await expect(dialog.getByText('Customer is ill').first()).toBeVisible();
});

test('signing out and in again returns to the calendar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Acme Wellness Clinic' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'New booking' })).toBeVisible();
});
