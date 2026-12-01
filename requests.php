<?php
require __DIR__ . '/_common.php';

const COLS = "r.id, r.student_name AS student, r.student_id AS studentId, r.email, r.equip_key AS equipment,
              r.borrow_date AS borrowDate, r.return_date AS returnDate, r.purpose, r.status, r.returned_on AS returnedOn";

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $u = need_login();
    if ($u['role'] === 'admin') {
        $rows = $pdo->query('SELECT ' . COLS . ' FROM requests r ORDER BY r.id')->fetchAll();
    } else {
        $st = $pdo->prepare('SELECT ' . COLS . ' FROM requests r WHERE r.user_id = ? ORDER BY r.id DESC');
        $st->execute([$u['id']]);
        $rows = $st->fetchAll();
    }
    foreach ($rows as &$r) $r['id'] = (int)$r['id'];
    out($rows);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['error' => 'Method not allowed.'], 405);

$d = body();
$action = $d['action'] ?? '';

// ---- Student submits a request ----
if ($action === 'create') {
    $u = need_login();
    if ($u['role'] !== 'student') out(['error' => 'Only students can request equipment.'], 403);

    $key = (string)($d['equipment'] ?? '');
    $b = (string)($d['borrowDate'] ?? '');
    $r = (string)($d['returnDate'] ?? '');
    $purpose = trim((string)($d['purpose'] ?? ''));
    $dateOk = fn($x) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $x) === 1;
    if (!$dateOk($b) || !$dateOk($r) || $purpose === '') out(['error' => 'Please complete all fields.'], 400);
    if ($r < $b) out(['error' => 'Return date cannot be earlier than the borrow date.'], 400);

    $pdo->beginTransaction();
    $s = stock_row($pdo, $key, true);
    if (!$s) fail($pdo, 'Unknown equipment.', 404);
    if ($s['left'] <= 0) fail($pdo, 'Sorry, that equipment is out of stock right now.', 409);
    $ins = $pdo->prepare("INSERT INTO requests (user_id, equip_key, student_name, student_id, email, borrow_date, return_date, purpose)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    $ins->execute([$u['id'], $key, $u['name'], $u['studentId'], $u['email'], $b, $r, $purpose]);
    $id = (int)$pdo->lastInsertId();
    $pdo->commit();
    out(['ok' => true, 'id' => $id], 201);
}

// ---- Admin: approve / reject / return ----
if (in_array($action, ['approve', 'reject', 'return'], true)) {
    need_admin();
    $id = (int)($d['id'] ?? 0);

    $pdo->beginTransaction();
    $st = $pdo->prepare('SELECT status, equip_key FROM requests WHERE id = ? FOR UPDATE');
    $st->execute([$id]);
    $req = $st->fetch();
    if (!$req) fail($pdo, 'Request not found.', 404);

    if ($action === 'approve') {
        if ($req['status'] !== 'Pending') fail($pdo, 'This request is no longer pending.', 409);
        $s = stock_row($pdo, $req['equip_key'], true);
        if (!$s || $s['left'] <= 0) fail($pdo, 'None left in stock. Increase the stock on the equipment details page first.', 409);
        $pdo->prepare("UPDATE requests SET status = 'Approved' WHERE id = ?")->execute([$id]);
    } elseif ($action === 'reject') {
        if ($req['status'] !== 'Pending') fail($pdo, 'This request is no longer pending.', 409);
        $pdo->prepare("UPDATE requests SET status = 'Rejected' WHERE id = ?")->execute([$id]);
    } else {
        if ($req['status'] !== 'Approved') fail($pdo, 'Only approved requests can be marked as returned.', 409);
        $pdo->prepare("UPDATE requests SET status = 'Returned', returned_on = CURDATE() WHERE id = ?")->execute([$id]);
    }
    $pdo->commit();
    out(['ok' => true]);
}

out(['error' => 'Unknown action.'], 400);
