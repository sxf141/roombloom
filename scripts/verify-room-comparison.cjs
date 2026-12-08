// Run against a served build: node scripts/verify-room-comparison.cjs http://localhost:4173
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium } = require('playwright');
const photo = require('../lib/example-room.json');

async function checkRoom(browser, url, width, photoEntry) {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  try {
    const page = await context.newPage();
    await page.goto(url);
    const tool = page.locator('#rb-tool');
    const results = tool.locator('[data-arrangement]');
    const inventory = tool.locator('#rb-furniture');
    const checklist = tool.locator('#rb-export-text');
    const confirm = tool.locator('[data-jtbd-action=generate]');
    assert.equal(await results.count(), 0);
    if (photoEntry === 'file') {
      const chooser = page.waitForEvent('filechooser');
      await tool.locator('.rb-drop').click();
      await (await chooser).setFiles(resolve(__dirname, '../public' + photo.src));
    } else {
      await tool.locator('[data-shipsite-example=detect-furniture]').click();
    }
    await tool.locator('canvas').first().waitFor();
    for (const piece of ['Coffee table', 'Side table']) {
      const input = `Sofa\n${piece}\nChair`;
      await inventory.fill(input);
      assert.equal(await inventory.inputValue(), input);
      assert.equal(await results.count(), 0, 'Editing must invalidate the previous comparison');
      assert.equal(await checklist.inputValue(), '');
      await confirm.click();
      const a = tool.locator('[data-arrangement=a]');
      await a.waitFor();
      const first = await a.innerText();
      assert.ok(first.includes(`${piece} along a free room edge`), first);
      assert.ok(first.includes(`A direct route takes priority; ${piece} may be farther`), first);
      await tool.getByRole('button', {name: 'B · Group by use'}).click();
      const second = await tool.locator('[data-arrangement=b]').innerText();
      assert.ok(second.includes(`${piece} beside Sofa`), second);
      assert.ok(second.includes(`${piece} stays close at hand, but walking around it may mean a longer route.`), second);
      if (piece === 'Side table') assert.doesNotMatch(first + second, /Coffee table/i);
      console.log(`${width}px (${photoEntry}) confirmed ${JSON.stringify(input)}:\n${first}\n${second}`);
    }
    const text = await checklist.inputValue();
    assert.match(text, /Side table/i);
    assert.doesNotMatch(text, /Coffee table/i);
    await tool.getByRole('button', {name: 'Copy text'}).click();
    await page.waitForFunction(() => navigator.clipboard.readText().then(value => value === document.querySelector('#rb-export-text').value));
    console.log(`Verified ${text.length} characters exported at ${width}px`);
  } finally { await context.close(); }
}

(async () => {
  const url = process.argv[2];
  assert.ok(url, 'Pass the URL of the built homepage');
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) await checkRoom(browser, url, width, 'file');
    await checkRoom(browser, url, 390, 'sample photo');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
