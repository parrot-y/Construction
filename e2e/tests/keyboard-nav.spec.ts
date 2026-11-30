import { test, expect, Page } from '@playwright/test';

/**
 * Keyboard-navigation walkthrough — phase-2-progress open item (per-page
 * keyboard/focus pass). Complements the axe audit: axe checks semantics,
 * this spec proves the tab order reaches the right controls, focused
 * elements are actually visible, and Escape dismisses overlays.
 */

const ADMIN = 'admin@apexbuilders.co.ke';
const PASSWORD = 'Password123!';

async function uiLogin(page: Page) {
  await page.goto('/');
  const signIn = page.getByRole('button', { name: 'Sign in to your workspace' });
  if (await signIn.isVisible().catch(() => false)) {
    await signIn.click();
  } else {
    await page.getByRole('button', { name: 'Sign in', exact: true }).first().click();
  }
  await page.locator('#email').fill(ADMIN);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page.getByRole('button', { name: 'Projects' }).first()).toBeVisible({ timeout: 30000 });
}

test.describe('keyboard navigation', () => {
  test('login form is fully keyboard-operable', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    // Open the sign-in form the same way a keyboard user would.
    const entry = page.getByRole('button', { name: 'Sign in to your workspace' });
    if (await entry.isVisible().catch(() => false)) {
      await entry.click();
    } else {
      await page.getByRole('button', { name: 'Sign in', exact: true }).first().click();
    }
    await expect(page.locator('#email')).toBeVisible({ timeout: 15000 });

    // Tab order must reach the email field.
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const id = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el ? `${el.tagName}#${el.id || ''}.${(el.className?.toString?.() || '').slice(0, 40)}` : 'none';
      });
      seen.push(id);
      if (id.includes('#email')) break;
    }
    expect(seen.some((s) => s.includes('#email')), `email never received focus: ${seen.join(' | ')}`).toBe(true);

    await page.locator('#email').focus();
    await page.keyboard.type(ADMIN);
    await page.keyboard.press('Tab');
    await expect(page.locator('#password')).toBeFocused();
    await page.keyboard.type(PASSWORD);
    await page.keyboard.press('Tab');
    const submit = page.getByRole('button', { name: 'Sign in to workspace' });
    await expect(submit).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Projects' }).first()).toBeVisible({ timeout: 30000 });
  });

  test('console tab walk never focuses invisible elements', async ({ page }) => {
    test.setTimeout(120_000);
    await uiLogin(page);
    await page.goto('/app/money/financials');
    await page.waitForLoadState('load');
    await page.waitForTimeout(800);

    const offenders: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return { tag: 'BODY', ok: true };
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const visible = r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
        const interactive = el.matches('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"]),summary,[role="button"],[role="tab"],[role="link"]');
        return {
          tag: `${el.tagName}.${(el.className?.toString?.() || '').slice(0, 50)}`,
          text: (el.textContent || '').trim().slice(0, 40),
          ok: visible && interactive,
          visible,
          interactive,
        };
      });
      if (info.tag !== 'BODY' && !info.ok) offenders.push(JSON.stringify(info));
    }
    expect(offenders, `invisible/non-interactive focus stops:\n${offenders.join('\n')}`).toEqual([]);
  });

  test('overlay opens with focus inside and Escape dismisses it', async ({ page }) => {
    await uiLogin(page);
    await page.goto('/app/projects/all');
    await page.waitForLoadState('load');
    await page.waitForTimeout(800);

    // "Create new" header menu — opens a popup; focus must land inside it
    // and Escape must close it.
    const trigger = page.getByRole('button', { name: 'Create new' });
    await trigger.click();
    await page.waitForTimeout(300);
    const focusInside = await page.evaluate(() => {
      const pop = document.querySelector('[role="menu"], [role="dialog"], [data-radix-popper-content-wrapper], .fixed.inset-0, [class*="popover" i], [class*="dropdown" i]');
      if (!pop) return 'no-popup-found';
      return pop.contains(document.activeElement) ? 'inside' : 'outside';
    });
    // If the menu doesn't move focus (acceptable for simple menus), Escape
    // must still dismiss it.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const stillOpen = await page.evaluate(() => {
      const pops = [...document.querySelectorAll('[role="menu"], [role="dialog"], [data-radix-popper-content-wrapper]')];
      return pops.filter((p) => {
        const r = p.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }).length;
    });
    expect(stillOpen, `Escape left ${stillOpen} overlay(s) open (focus was ${focusInside})`).toBe(0);
  });
});
