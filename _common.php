<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/../connect.php';

set_exception_handler(function ($e) use (&$pdo) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) $pdo->rollBack();
    http_response_code(500);
    echo json_encode(['error' => 'Database error. Check that database.sql was imported.']);
    exit;
});

function body(): array {
    $d = json_decode(file_get_contents('php://input'), true);
    return is_array($d) ? $d : [];
}
function out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data);
    exit;
}
function fail(PDO $pdo, string $msg, int $code): void {
    if ($pdo->inTransaction()) $pdo->rollBack();
    out(['error' => $msg], $code);
}
function need_login(): array {
    if (empty($_SESSION['user'])) out(['error' => 'Please log in first.'], 401);
    return $_SESSION['user'];
}
function need_admin(): array {
    $u = need_login();
    if ($u['role'] !== 'admin') out(['error' => 'Administrator access only.'], 403);
    return $u;
}
// Total stock and number currently borrowed (approved, not yet returned) for one item.
function stock_row(PDO $pdo, string $key, bool $lock = false): ?array {
    $st = $pdo->prepare('SELECT total_stock FROM equipment WHERE equip_key = ?' . ($lock ? ' FOR UPDATE' : ''));
    $st->execute([$key]);
    $total = $st->fetchColumn();
    if ($total === false) return null;
    $b = $pdo->prepare("SELECT COUNT(*) FROM requests WHERE equip_key = ? AND status = 'Approved'");
    $b->execute([$key]);
    $borrowed = (int)$b->fetchColumn();
    return ['total' => (int)$total, 'borrowed' => $borrowed, 'left' => max(0, (int)$total - $borrowed)];
}
