/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { readFileSync } from 'node:fs'
import { uploadFile } from '../support/api'
import { clickOnTableThreeDotMenu, loadTable } from '../support/commands'
import { test, expect } from '../support/fixtures'

test.beforeEach(async ({ userPage: { page } }) => {
	await page.goto('/index.php/apps/tables')
	await loadTable(page, 'Welcome to Nextcloud Tables!')
	await clickOnTableThreeDotMenu(page, 'Import')
})

test('Import preview shows the rejected upload type', async ({ userPage: { page } }) => {
	const dialog = page.getByRole('dialog', { name: 'Import table' })
	await dialog.locator('input[type=file]').setInputFiles({
		name: 'report.csv',
		mimeType: 'text/csv',
		buffer: readFileSync('playwright/fixtures/NC_server_test.pdf'),
	})
	await dialog.getByRole('button', { name: 'Preview' }).click()
	await expect(dialog.getByText('File type not supported: application/pdf')).toBeVisible()
})

test('Import preview shows why a file from Files could not be read', async ({ userPage: { page, user } }) => {
	await uploadFile(page.request, user, 'report.csv', 'text/csv', 'Name\nAlice')
	const dialog = page.getByRole('dialog', { name: 'Import table' })
	await dialog.getByRole('button', { name: 'Select from Files' }).click()
	await page.getByRole('row', { name: /report/ }).click()
	await page.getByRole('button', { name: 'Import', exact: true }).click()
	await expect(dialog.getByText(/report.csv/)).toBeVisible()
	await page.request.delete('/remote.php/webdav/report.csv', {
		headers: { Authorization: 'Basic ' + Buffer.from(`${user.userId}:${user.password}`).toString('base64') },
		failOnStatusCode: true,
	})
	await dialog.getByRole('button', { name: 'Preview' }).click()
	await expect(dialog.getByText('File for import could not be found.')).toBeVisible()
})

test('Import preview keeps the fallback when the request fails without a response', async ({ userPage: { page } }) => {
	await page.route('**/importupload-preview/**', route => route.abort())
	const dialog = page.getByRole('dialog', { name: 'Import table' })
	await dialog.locator('input[type=file]').setInputFiles('playwright/fixtures/test-import.csv')
	await dialog.getByRole('button', { name: 'Preview' }).click()
	await expect(dialog.getByText('Could not import data due to unknown errors.')).toBeVisible()
})
