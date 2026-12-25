<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$clientIp = $_SERVER['REMOTE_ADDR'] ?? '';
if (!in_array($clientIp, ['127.0.0.1', '::1', '::ffff:127.0.0.1'], true)) {
    respond(403, ['error' => 'Local access only']);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    respond(405, ['error' => 'Method not allowed']);
}

try {
    $config = require __DIR__ . '/config.php';
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $config['host'],
        $config['port'],
        $config['database']
    );
    $pdo = new PDO($dsn, $config['user'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    if ($method === 'GET') {
        $row = $pdo->query('SELECT state_json FROM app_state WHERE state_id = 1')->fetch();
        $state = $row ? json_decode($row['state_json'], true) : null;
        if ($row && !is_array($state)) {
            respond(500, ['error' => 'Stored application state is invalid']);
        }
        respond(200, ['state' => $state]);
    }

    $request = json_decode(file_get_contents('php://input'), true);
    $state = $request['state'] ?? null;
    if (!is_array($state) || !is_array($state['products'] ?? null) || !is_array($state['orders'] ?? null)) {
        respond(400, ['error' => 'Invalid application state']);
    }

    $statement = $pdo->prepare(
        'INSERT INTO app_state (state_id, state_json) VALUES (1, :state) '
        . 'ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)'
    );
    $statement->execute([
        'state' => json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    ]);

    respond(200, ['saved' => true]);
} catch (Throwable $error) {
    respond(503, ['error' => 'Database unavailable. Check api/config.local.php and MySQL.']);
}