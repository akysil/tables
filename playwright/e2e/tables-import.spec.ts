/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { test, expect } from '../support/fixtures'
import { clickOnNavigationTableMenu, getNavigationNodeId, loadTable, loadView } from '../support/commands'

const table = 'Welcome to Nextcloud Tables!'
const view = 'Check yourself!'

for (const target of ['view', 'table'] as const) {
	test(`import preview loads columns for the selected ${target} from the sidebar`, async ({ userPage: { page } }) => {
		await page.goto('/index.php/apps/tables')
		await loadTable(page, table)
		if (target === 'table') {
			await loadView(page, view)
		}

		const id = await getNavigationNodeId(page, target, target === 'view' ? view : table)
		if (target === 'view') {
			const item = page.locator('[data-cy="navigationViewItem"]').filter({ hasText: view }).first()
			await item.hover()
			await item.getByRole('button', { name: 'Actions' }).click()
			await page.getByRole('menuitem', { name: 'Import', exact: true }).click()
		} else {
			await clickOnNavigationTableMenu(page, table, 'Import rows')
		}
		await page.getByRole('dialog').locator('input[type="file"]').setInputFiles('playwright/fixtures/test-import.csv')

		const columns = page.waitForResponse(/\/api\/1\/(tables|views)\/\d+\/columns$/)
		await page.getByRole('button', { name: 'Preview', exact: true }).click()
		expect((await columns).url()).toContain(`/api/1/${target}s/${id}/columns`)
	})
}
