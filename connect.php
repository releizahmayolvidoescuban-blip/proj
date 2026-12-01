<?php
$host = 'localhost';
$db = 'equipment_db';
$user = 'root';
$pass = '';          // XAMPP default: empty. Change it if you set a MySQL/MariaDB password.
$charset = 'utf8mb4';

$dsn = "mysql:host=$host;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
];

try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Cannot connect to the database. Is MySQL running in XAMPP and was database.sql imported?']);
    exit;
}
