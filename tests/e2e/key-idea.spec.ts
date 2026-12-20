import { expect, test, type Page } from '@playwright/test'

async function load(page: Page, preset: string) {
  await page.getByTestId('home-link').click()
  await page.getByTestId(`preset-${preset}`).click()
}
const chip = (page: Page, id: string, type: string) =>
  page.getByTestId(`result-row-${id}`).getByText(type, { exact: true }).evaluate((e) => getComputedStyle(e).backgroundColor)

test('YOLOv1 explains its loss on demand from view help', async ({ page }) => {
  await page.goto('/#/model')
  await load(page, 'yolov1')
  const formula = page.getByTestId('model-formula')
  await expect(formula).toBeHidden()
  await page.getByTestId('color-key-button').click()
  await page.getByRole('button', { name: 'Training loss' }).click()
  await expect(formula).toContainText('single loss trains boxes, confidence and classes together')
  await expect(formula.locator('.katex')).toHaveCount(6)
  await expect(formula.locator('.katex-error')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(formula).toBeHidden()
})

test('a plain layer, an openable block and the key block have three different colours', async ({ page }) => {
  await page.goto('/#/model')
  await load(page, 'mask-rcnn')
  const colors = await Promise.all([chip(page, 'stem_conv', 'Conv2d'), chip(page, 'stage1_1', 'Bottleneck'), chip(page, 'roi_heads', 'RoIHeads')])
  expect(new Set(colors).size).toBe(3)

  await page.getByTestId('color-key-button').click()
  await expect(page.getByTestId('color-key')).toContainText('open it to see inside')
  await page.keyboard.press('Escape')
  await page.getByTestId('tab-3d').click()
  await expect(page.getByTestId('label3d-roi_heads')).toContainText('RoIHeads ↗')
})

test('the Inside legend explains the colours seen through a glass box', async ({ page }) => {
  await page.goto('/#/model')
  await load(page, 'resnet50')
  await page.getByTestId('inside-open-stage1_1').click()
  const legend = page.getByRole('list', { name: 'Legend' })
  await expect(legend).toContainText('Group of steps')
  await expect(legend).toContainText('Convolution')
})
