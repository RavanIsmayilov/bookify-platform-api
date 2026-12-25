import { expect, test } from '@playwright/test';

test('a customer books a visit and the clinic sees it', async ({ page }) => {
  await page.goto('/book/acme-wellness');
  await page.getByRole('radio', { name: /Massage/ }).click();
  await page
    .getByRole('region', { name: 'Free times' })
    .getByRole('button', { name: /^\d\d:\d\d$/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('timer')).toContainText('This time is yours for');

  await page.getByRole('button', { name: 'Book this time' }).click();
  await expect(page.getByText('Enter a first name')).toBeVisible();

  await page.getByLabel('First name').fill('Zemfira');
  await page.getByLabel('Last name').fill('Testova');
  await page.getByLabel('Phone').fill('+994 50 000 00 00');
  await page.getByRole('button', { name: 'Book this time' }).click();
  await expect(page.getByRole('heading', { name: /See you on/ })).toBeVisible();

  await page.goto('/customers');
  await page.getByLabel('Find someone').fill('Zemfira');
  await expect(page.getByText('Zemfira Testova')).toBeVisible();
});

test('an unknown booking page says so', async ({ page }) => {
  await page.goto('/book/nobody');
  await expect(page.getByRole('heading', { name: /doesn’t exist/ })).toBeVisible();
});
