<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Tables\Tests\Unit\Service;

use OCA\Tables\Activity\ActivityManager;
use OCA\Tables\Db\Column;
use OCA\Tables\Db\ColumnMapper;
use OCA\Tables\Db\Row2;
use OCA\Tables\Db\Row2Mapper;
use OCA\Tables\Db\TableMapper;
use OCA\Tables\Db\View;
use OCA\Tables\Db\ViewMapper;
use OCA\Tables\Event\RowUpdatedEvent;
use OCA\Tables\Helper\ColumnsHelper;
use OCA\Tables\Notification\NotificationHelper;
use OCA\Tables\Service\ColumnTypes\SuperBusiness;
use OCA\Tables\Service\PermissionsService;
use OCA\Tables\Service\RowService;
use OCA\Tables\Service\RowVisibilityService;
use OCP\EventDispatcher\IEventDispatcher;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

final class RowServiceUpdateTest extends TestCase {
	public function testViewUpdateKeepsHiddenAliasesOnlyInWebhook(): void {
		$columns = [];
		foreach ([1 => 'customer', 2 => 'account_code', 3 => null] as $id => $name) {
			$column = new Column();
			$column->setId($id);
			$column->setTechnicalName($name);
			$columns[$id] = $column;
		}
		$columnMapper = $this->createMock(ColumnMapper::class);
		$columnMapper->method('findAllByTable')->willReturn(array_values($columns));
		$columnMapper->method('findAll')->willReturnCallback(static fn (array $ids) => array_map(static fn (int $id) => $columns[$id], $ids));

		$view = new View();
		$view->setColumnsArray([1]);
		$views = $this->createMock(ViewMapper::class);
		$views->method('find')->willReturn($view);
		$permissions = $this->createMock(PermissionsService::class);
		$permissions->method('canReadRowsByElementId')->willReturn(true);
		$permissions->method('canUpdateRowsByViewId')->willReturn(true);

		$row = new Row2();
		$row->setId(4);
		$row->setTableId(5);
		$hidden = ['columnId' => 2, 'value' => 'abc'];
		$unnamed = ['columnId' => 3, 'value' => 'other'];
		$row->setData([['columnId' => 1, 'value' => 'old'], $hidden, $unnamed]);
		$rows = $this->createMock(Row2Mapper::class);
		$rows->method('getTableIdForRow')->willReturn(5);
		$rows->method('find')->willReturn($row);
		$rows->method('isRowInViewPresent')->willReturn(true);
		$rows->method('update')->willReturnArgument(0);

		$logger = new NullLogger();
		$helper = $this->createMock(ColumnsHelper::class);
		$helper->method('getColumnBusinessObject')->willReturn(new SuperBusiness($logger));
		$visible = ['columnId' => 1, 'value' => 'new'];
		$events = $this->createMock(IEventDispatcher::class);
		$events->expects($this->once())->method('dispatchTyped')->willReturnCallback(function (RowUpdatedEvent $event) use ($visible, $hidden, $unnamed): void {
			$this->assertSame(['customer' => $visible, 'account_code' => $hidden, 'column_3' => $unnamed], $event->getWebhookSerializable()['dataByAlias']);
		});

		$service = new RowService($logger, 'alice', $permissions, $columnMapper, $views, $this->createMock(TableMapper::class),
			$rows, $events, $helper, $this->createMock(ActivityManager::class), $this->createMock(NotificationHelper::class),
			$this->createMock(RowVisibilityService::class));
		$result = $service->updateSet(4, 6, [$visible], 'alice', null);
		$this->assertSame(['customer' => $visible], $result->getDataByAlias());
		$this->assertSame([$visible], $result->getData());
	}
}
