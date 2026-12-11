import { test, expect } from '@playwright/test';

// Keep combat fixtures reproducible. Random session entry is covered separately.
test.beforeEach(async ({ page }) => {
  await page.addInitScript((seeds) => {
    const params = new URLSearchParams(location.search);
    const seed = params.get("demo") === "woods"
      ? seeds[Number(params.get("battle")) - 1] ?? 17011
      : 17011;
    const randomValues = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (values) => {
      crypto.getRandomValues = randomValues;
      values.fill(seed);
      return values;
    };
  }, OPENING.map(encounter => encounter.seed));
});
import { randomUUID } from 'node:crypto';
import { combatStats, legalMoves, WOODS_BALANCE_RULES } from '@gemora/game-core';
import { OPENING, createOpeningBattle, applyOpeningMove, victoryStars } from '@gemora/game-core/opening';

async function win(page, state) {
  let current = state;
  while (current.status === 'active') {
    if (current.heroes[current.actor].mana >= 40 && !current.heroes[current.actor].usedSkill) {
      await page.locator('[data-skill]').click();
      current = applyOpeningMove(current, ['skill']).state;
    } else {
      const candidates = legalMoves(current.board).map(([a,b]) => ({a,b, result:applyOpeningMove(current,['swap',a,b]).state}));
      const best = candidates.sort((a,b)=>a.result.enemies[0].hp-b.result.enemies[0].hp)[0];
      await page.locator(`[data-cell="${best.a}"]`).click();
      await page.locator(`[data-cell="${best.b}"]`).click();
      current = best.result;
    }
    await expect(page.locator('#b-board')).toHaveAttribute('aria-busy', 'false', { timeout: 15000 });
  }
  expect(current.status).toBe('won');
  return current;
}

for (const width of [1280, 390]) test(`starter grant and forest encounters at ${width}px`, async ({ page }, testInfo) => {
  test.setTimeout(60000);
  test.skip(!process.env.TEST_DATABASE_URL, 'Requires the isolated backend');
  await page.setViewportSize({ width, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const id = randomUUID().slice(0, 8);
  const credentials = { email: `opening-${id}@example.test`, password: 'Forest journey 2026!' };
  const post = (path, data) => page.request.post('/api/v1/' + path, { data, headers: { Origin: 'http://localhost:8080' } });
  expect((await post('auth/register', credentials)).status()).toBe(201);
  expect((await post('auth/login', credentials)).status()).toBe(200);
  await page.goto('/home');
  await page.getByLabel('Name', { exact: true }).fill('Gem' + id);
  await page.getByRole('button', { name: "Let's play" }).click();
  const gearRequests = [];
  page.on('request', req => {
    const url = new URL(req.url());
    if (url.pathname.endsWith('/equipment')) gearRequests.push(url.search);
  });
  await page.getByRole('button', { name: 'Pets', exact: true }).click();
  await expect(page.locator('[data-pick="gem"]')).toContainText('Gem');
  expect(gearRequests).toEqual([]);
  await page.locator('[data-pick="gem"]').click();
  await expect(page.getByRole('button', { name: 'Level Up' })).toBeVisible();
  await page.locator('[data-slot="1"]').click();
  await expect(page.locator('.gear-results')).toContainText('Cloudtuft Bracer');
  expect(gearRequests).toEqual(['?scope=worn', '']);
  await page.locator('[data-dismiss]').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name:'Adventure PvE' }).click();
  await expect(page).toHaveURL(/\/campaign$/);
  await page.locator('[data-action=continue]').click();
  await page.locator('[data-stage="0"]').click();
  const firstStarted = page.waitForResponse(r => r.url().endsWith('/opening/start'));
  await page.getByRole('link', {name:'Play'}).click();
  const firstSnapshot = await (await firstStarted).json();
  await expect(page.locator('#b-player-hud')).toContainText('Gem');
  await expect(page.locator('[data-matchup]')).toHaveText('Neutral ×1');
  await expect.poll(() => page.locator('#b-dummy-stage img').evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
  if (width === 390) {
    await page.route('**/api/v1/players/me/opening/complete', async route => {
      const saved = await route.fetch();
      expect(saved.status()).toBe(200);
      await route.abort('failed');
    }, {times:1});
  }
  await expect(page.locator('#b-board')).toHaveAttribute('data-renderer','pixi');
  const won = await win(page, createOpeningBattle(1, firstSnapshot.team, firstSnapshot.builds, firstSnapshot.seed, firstSnapshot.rules));
  if (width === 390) await page.getByRole('button', {name:'Retry saving victory'}).click();
  await expect(page.getByRole('img', { name: `${victoryStars(won)} out of 3 stars` })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to Shrine' })).toHaveAttribute('href', '/home?summon=1');
  await expect(page.getByText('+10 Free Summons', { exact: true })).toBeVisible();
  const secondStarted = page.waitForResponse(r => r.url().endsWith('/opening/start'));
  await page.getByRole('link', { name:'Next' }).click();
  const secondSnapshot = await (await secondStarted).json();
  await expect(page).toHaveURL(/battle=2/);
  await expect(page.locator('[data-matchup]')).toHaveText('Neutral ×1');
  if (await page.locator('.b-switch-wheel').isVisible()) await page.locator('.b-switch-wheel').press('Enter');
  await page.locator('[data-actor="1"]').click();
  await expect(page.locator('[data-matchup]')).toHaveText('↑ Advantage ×1.25');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path: testInfo.outputPath('element-matchup.png')});
  const second = applyOpeningMove(createOpeningBattle(2, secondSnapshot.team, secondSnapshot.builds, secondSnapshot.seed, secondSnapshot.rules), ['switch',1]).state;
  await win(page, second);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('link', {name:'Back to Map'}).click();
  await expect(page.locator('[data-stage="1"]')).toBeFocused();
  await page.reload();
  await expect(page.locator('.d-compact-progress')).toHaveText('2/10');
  const saved = await (await page.request.get('/api/v1/players/me/home')).json();
  expect(saved.economy.inventory.find(item => item.itemCode === 'PRISM_SUMMON_TICKET')?.quantity).toBe(10);
  expect(saved.economy.inventory.find(item => item.itemCode === 'WILD_DRAKE_SCALE')).toBeUndefined();
  const stage = saved.roster.campaignProgress.find(stage => stage.realm === 'nature' && stage.stage === 2);
  expect(stage.bestStars).toBe(stage.rewardedStars);
  const eggs = saved.economy.inventory.find(item => item.itemCode === 'RAINBOW_GACHA_EGG').quantity;
  expect(eggs).toBe(stage.bestStars * 3);
  expect(saved.roster.pets.map(p => [p.species,p.slot])).toEqual([['gem',1],['leafwing',2]]);
  await page.goto('/home?summon=1');
  await expect(page.getByRole('button', { name: 'Free x10', exact: true })).toBeVisible();
  const draw = page.waitForResponse(response => response.url().endsWith('/economy/summon'));
  await page.getByRole('button', { name: 'Free x10', exact: true }).click();
  expect((await draw).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Summon results' })).toBeVisible();
  const summoned = await (await page.request.get('/api/v1/players/me/home')).json();
  expect(summoned.economy.inventory.find(item => item.itemCode === 'PRISM_SUMMON_TICKET')).toBeUndefined();
  expect(summoned.economy.inventory.find(item => item.itemCode === 'RAINBOW_GACHA_EGG').quantity).toBe(eggs);
  expect(errors).toEqual([]);
});

test('Woods demo uses a single background and can exit from its map or battle', async ({ page }, testInfo) => {
  for (const [width, height] of [[1920, 960], [390, 844], [844, 390], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/?preview=campaign&realm=nature');
    await page.getByRole('link', { name: 'Test all 10' }).click();
    await expect(page.locator('.d-node.locked')).toHaveCount(0);
    await page.getByRole('link', { name: 'Exit demo', exact: true }).click();
    await expect(page).toHaveURL('/?preview=campaign&realm=nature');
    await expect(page.locator('.d-node.locked')).toHaveCount(6);

    await page.getByRole('link', { name: 'Test all 10' }).click();
    await page.locator('[data-stage="9"]').click();
    await page.getByRole('link', { name: 'Play demo', exact: true }).click();
    await expect(page.locator('#b-board')).toBeVisible();
    expect(await page.evaluate(() => {
      const compact = matchMedia('(max-width: 759px), (orientation: landscape) and (max-width: 1000px) and (max-height: 540px)').matches;
      const scene = compact ? document.querySelector('.b-stage') : document.body;
      const background = getComputedStyle(scene, '::before');
      return {
        size: background.backgroundSize.split(', ').at(-1),
        repeat: background.backgroundRepeat.split(', ').at(-1),
        images: background.backgroundImage.match(/url\(/g)?.length,
      };
    })).toEqual({ size: 'cover', repeat: 'no-repeat', images: 1 });
    const exit = page.getByRole('link', { name: 'Exit demo', exact: true });
    await expect(exit).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`woods-demo-${width}.png`) });
    await exit.click();
    await page.locator('.b-pause-dialog').getByRole('button', { name: 'Back to Map' }).click();
    await expect(page).toHaveURL('/?preview=campaign&realm=nature');
    await expect(page.locator('.d-node.locked')).toHaveCount(6);
    await expect(page.getByRole('link', { name: 'Exit demo', exact: true })).toHaveCount(0);
  }
});

test('Woods demo retains the signed-in campaign exit across map and battle links', async ({ page }) => {
  await page.goto('/?preview=campaign&realm=nature&demo=woods&return=campaign');
  const exit = page.getByRole('link', { name: 'Exit demo', exact: true });
  await expect(exit).toHaveAttribute('href', '/campaign?realm=nature');
  await page.locator('[data-stage="0"]').click();
  await page.getByRole('link', { name: 'Play demo', exact: true }).click();
  await expect(exit).toHaveAttribute('href', '/campaign?realm=nature');
  await page.getByRole('link', { name: 'Back to Whispering Woods' }).click();
  await page.locator('.b-pause-dialog').getByRole('button', { name: 'Back to Map' }).click();
  await expect(page).toHaveURL(/demo=woods&return=campaign/);
  await expect(exit).toHaveAttribute('href', '/campaign?realm=nature');
  await page.getByRole('button', { name: 'World map', exact: true }).click();
  await expect(exit).toBeVisible();
  await expect(exit).toHaveAttribute('href', '/campaign?realm=nature');
});

test('Woods demo victory supports retry, next, and returning to the selected encounter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = '/?preview=campaign&realm=nature&demo=woods';
  await page.goto(demo + '&battle=1#stage=1&scroll=0&width=390');
  await expect(page.locator('#b-board')).toHaveAttribute('data-renderer', 'pixi');
  const battle = createOpeningBattle(1, ['gem', 'leafwing'], undefined, undefined, WOODS_BALANCE_RULES);
  await win(page, battle);
  const result = page.getByRole('dialog', { name: 'Victory' });
  await expect(result.getByRole('img', { name: '3 out of 3 stars' })).toBeVisible();
  await expect(result.getByRole('link', { name: 'Next' })).toBeInViewport();
  await expect(result.getByRole('link', { name: 'Back to Map' })).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(result).toBeVisible();

  await result.getByRole('link', { name: 'Retry', exact: true }).click();
  await expect(page.locator('#b-board')).toHaveAttribute('data-renderer', 'pixi');
  await expect(result).toBeHidden();
  await expect(page.locator('#b-turn')).toHaveText('1');
  await win(page, battle);
  await result.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL(/battle=2$/);
  await page.getByRole('link', { name: 'Back to Whispering Woods' }).click();
  await page.locator('.b-pause-dialog').getByRole('button', { name: 'Back to Map' }).click();
  await expect(page.locator('[data-stage="1"]')).toBeFocused();
});

test('Woods victory offers the map as the primary action after stage ten', async ({ page }) => {
  const team = ['gem', 'leafwing'];
  const level = 60;
  const builds = Object.fromEntries(team.map(pet => [pet, combatStats(pet, [], level)]));
  await page.addInitScript(({ team, level }) => {
    sessionStorage.setItem('gemora.preview.pet-growth.v1', JSON.stringify({
      pets: Object.fromEntries(team.map(pet => [pet, { level, cap: 60, exp: 0 }])),
      stock: {},
    }));
  }, { team, level });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?preview=campaign&realm=nature&demo=woods&battle=9');
  await expect(page.locator('#b-board')).toHaveAttribute('data-renderer', 'pixi');
  const result = page.getByRole('dialog', { name: 'Victory' });
  await win(page, createOpeningBattle(9, team, builds, undefined, WOODS_BALANCE_RULES));
  await result.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL(/battle=10$/);
  await expect(page.locator('#b-board')).toHaveAttribute('data-renderer', 'pixi');
  await win(page, createOpeningBattle(10, team, builds, undefined, WOODS_BALANCE_RULES));
  const eggChest = result.locator('.campaign-earned-chest').filter({ hasText: 'Open Egg Chest' });
  const contents = eggChest.locator('.campaign-reward-row');
  await expect(eggChest).toBeVisible();
  await expect(contents).toBeHidden();
  await eggChest.locator('summary').click();
  await expect(contents).toBeVisible();
  await expect(contents).toContainText(/\+(?:[5-9]|10) Rainbow Eggs/);
  await expect(result.getByRole('link', { name: 'Next' })).toHaveCount(0);
  await expect(result.getByRole('link', { name: 'Back to Map' })).toHaveClass('b-victory-primary');
  page.once('dialog', dialog => dialog.accept());
  await result.getByRole('link', { name: 'Back to Map' }).click();
  await expect(page.locator('[data-stage="9"]')).toBeFocused();
});

test('Story victory keeps the result open when saving fails and enables Next after retry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const battleId = randomUUID();
  let attempts = 0;
  let submitted;
  await page.route('**/api/v1/players/me/opening/start', route =>
    route.fulfill({ json: { battleId, seed: 17011, team: ['gem'], builds: {} } }),
  );
  await page.route('**/api/v1/players/me/opening/complete', async route => {
    attempts++;
    const body = route.request().postDataJSON();
    expect(body.battleId).toBe(battleId);
    if (attempts === 1) {
      submitted = body;
      await route.abort('failed');
      return;
    }
    expect(body).toEqual(submitted);
    await route.fulfill({ json: { openingCleared: 1, pets: [], reward: 'leafwing' } });
  });
  await page.goto('/campaign?realm=nature&battle=1');
  await expect(page.locator('#b-board')).toHaveAttribute('data-renderer', 'pixi');
  await win(page, createOpeningBattle(1, ['gem'], undefined, 17011));
  const result = page.getByRole('dialog', { name: 'Victory' });
  await expect(result.getByRole('img', { name: '3 out of 3 stars' })).toBeVisible();
  await expect(result.getByRole('link', { name: 'Next' })).toHaveCount(0);
  await result.getByRole('button', { name: 'Retry saving victory' }).click();
  await expect(result.getByRole('status')).toHaveText('Leafwing joined your collection!');
  await expect(result.getByRole('link', { name: 'Next' })).toBeVisible();
  expect(attempts).toBe(2);
});
