<?php
require __DIR__ . '/_common.php';
$action = $_GET['action'] ?? '';
$d = body();

function session_user(array $row): array {
    return ['id' => (int)$row['id'], 'name' => $row['full_name'], 'email' => $row['email'],
            'studentId' => $row['school_id'], 'role' => $row['role']];
}

if ($action === 'me') {
    out(['user' => $_SESSION['user'] ?? null]);
}

if ($action === 'logout') {
    $_SESSION = [];
    session_destroy();
    out(['ok' => true]);
}

if ($action === 'signup') {
    $name = trim($d['name'] ?? '');
    $email = strtolower(trim($d['email'] ?? ''));
    $sid = trim($d['id'] ?? '');
    $pw = (string)($d['password'] ?? '');
    if ($name === '' || $sid === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) out(['error' => 'Please fill in all fields with valid details.'], 400);
    if (strlen($pw) < 6) out(['error' => 'Password must be at least 6 characters.'], 400);

    $chk = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $chk->execute([$email]);
    if ($chk->fetch()) out(['error' => 'An account with this email already exists.'], 409);

    $ins = $pdo->prepare("INSERT INTO users (full_name, email, school_id, password_hash, role) VALUES (?, ?, ?, ?, 'student')");
    $ins->execute([$name, $email, $sid, password_hash($pw, PASSWORD_DEFAULT)]);
    $row = ['id' => $pdo->lastInsertId(), 'full_name' => $name, 'email' => $email, 'school_id' => $sid, 'role' => 'student'];
    session_regenerate_id(true);
    $_SESSION['user'] = session_user($row);
    out(['user' => $_SESSION['user']], 201);
}

if ($action === 'login') {
    $email = strtolower(trim($d['email'] ?? ''));
    $pw = (string)($d['password'] ?? '');
    $role = ($d['role'] ?? 'student') === 'admin' ? 'admin' : 'student';

    $st = $pdo->prepare('SELECT * FROM users WHERE email = ?');
    $st->execute([$email]);
    $row = $st->fetch();
    if (!$row || !password_verify($pw, $row['password_hash']) || $row['role'] !== $role) {
        out(['error' => $role === 'admin' ? 'Administrator credentials are incorrect.'
                                           : 'Email or password is incorrect. If this is your first time, please sign up.'], 401);
    }
    session_regenerate_id(true);
    $_SESSION['user'] = session_user($row);
    out(['user' => $_SESSION['user']]);
}

out(['error' => 'Unknown action.'], 400);
