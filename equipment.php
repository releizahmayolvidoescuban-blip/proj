<?php
require __DIR__ . '/_common.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $rows = $pdo->query("
        SELECT e.equip_key AS `key`, e.name, e.total_stock AS total,
               (SELECT COUNT(*) FROM requests r WHERE r.equip_key = e.equip_key AND r.status = 'Approved') AS borrowed
        FROM equipment e ORDER BY e.name")->fetchAll();
    foreach ($rows as &$r) {
        $r['total'] = (int)$r['total'];
        $r['borrowed'] = (int)$r['borrowed'];
        $r['left'] = max(0, $r['total'] - $r['borrowed']);
    }
    out($rows);
}

// Admin sets "units left"; total stock is saved as left + currently borrowed.
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    need_admin();
    $d = body();
    $key = (string)($d['key'] ?? '');
    $left = $d['left'] ?? null;
    if (!is_numeric($left) || (int)$left < 0) out(['error' => 'Enter a number that is 0 or more.'], 400);

    $pdo->beginTransaction();
    $s = stock_row($pdo, $key, true);
    if (!$s) fail($pdo, 'Unknown equipment.', 404);
    $up = $pdo->prepare('UPDATE equipment SET total_stock = ? WHERE equip_key = ?');
    $up->execute([(int)$left + $s['borrowed'], $key]);
    $pdo->commit();
    out(['ok' => true]);
}
out(['error' => 'Method not allowed.'], 405);
