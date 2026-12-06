import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../lib/site-config.json', import.meta.url), 'utf8'));
const cases = config.toolSpecs.find(tool => tool.id === 'cloud-read').acceptance;

// The caller supplies a fresh Playwright page on the site's home page. Use an
// anonymous context for cloud-basic, and a provider-connected, explicitly
// authorized test context with quota for cloud-authorized-room. Never stub API
// responses or create an entitlement here. Upload only the declared fixture.
export async function verifyCloudRead(page, caseId) {
  assert.ok(['cloud-basic', 'cloud-authorized-room'].includes(caseId));
  const sample = cases.find(test => test.id === caseId);
  const file = sample.files.photo;
  await page.locator('#rb-photo').setInputFiles({ name: file.name, mimeType: file.mimeType, buffer: Buffer.from(file.base64, 'base64') });
  await page.locator('[data-tool-input="goal"]').selectOption(sample.given.goal);
  const cloud = page.locator('[data-capability="cloud-read"]');
  if (!(await cloud.evaluate(el => el.open))) await cloud.locator('summary').click();
  const endpoint = new URL('/api/analyze', page.url()).href;
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url() === endpoint && r.request().method() === 'POST', {timeout: 90000}),
    cloud.locator('[data-jtbd-action="analyze"]').click(),
  ]);
  const data = await response.json();
  let state, expected;
  if (caseId === 'cloud-basic') {
    assert.equal(response.status(), 401);
    assert.equal(data.error, 'unauthorized');
    state = 'validation_error';
    expected = sample.expect[0].value;
  } else {
    assert.equal(response.status(), 200, 'Authorized model read did not succeed');
    state = 'success';
    expected = Object.entries({keep: '保留', move: '挪动', measure: '量尺', buy: '添置'}).map(([key, label]) => {
      assert.ok(typeof data[key] === 'string' && data[key].trim(), `Missing model result: ${key}`);
      return `${label}：${data[key]}`;
    }).join('\n');
    assert.equal(data.text, expected);
  }
  const result = page.locator(`[data-capability="cloud-read"][data-state="${state}"] [data-tool-output]`);
  await result.waitFor({state: 'visible'});
  assert.equal(await result.innerText(), expected);
}
