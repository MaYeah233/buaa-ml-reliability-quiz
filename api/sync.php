<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

$dataDir = __DIR__ . DIRECTORY_SEPARATOR . 'data';
if (!is_dir($dataDir)) {
    @mkdir($dataDir, 0750, true);
}

function respond(int $code, array $payload): void {
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function validToken(?string $token): bool {
    return is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token) === 1;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $action = $_GET['action'] ?? '';
    if ($action === 'ping') {
        respond(200, ['ok' => true, 'mode' => 'php-json', 'writable' => is_writable($dataDir)]);
    }

    if ($action === 'pull') {
        $token = $_GET['token'] ?? '';
        if (!validToken($token)) {
            respond(400, ['ok' => false, 'error' => 'invalid_token']);
        }
        $file = $dataDir . DIRECTORY_SEPARATOR . $token . '.json';
        if (!is_file($file)) {
            respond(200, ['ok' => true, 'exists' => false, 'data' => null]);
        }
        $raw = @file_get_contents($file);
        if ($raw === false) {
            respond(500, ['ok' => false, 'error' => 'read_failed']);
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            respond(200, ['ok' => true, 'exists' => false, 'data' => null]);
        }
        respond(200, ['ok' => true, 'exists' => true, 'data' => $decoded]);
    }

    respond(400, ['ok' => false, 'error' => 'unknown_action']);
}

if ($method === 'POST') {
    $rawBody = @file_get_contents('php://input');
    if (!is_string($rawBody) || strlen($rawBody) === 0) {
        respond(400, ['ok' => false, 'error' => 'empty_body']);
    }
    // 限制单次同步体积 <= 1 MB
    if (strlen($rawBody) > 1048576) {
        respond(413, ['ok' => false, 'error' => 'payload_too_large']);
    }

    $body = json_decode($rawBody, true);
    if (!is_array($body)) {
        respond(400, ['ok' => false, 'error' => 'invalid_json']);
    }

    $action = $body['action'] ?? '';
    $token = $body['token'] ?? '';
    $data = $body['data'] ?? null;

    if ($action !== 'push' || !validToken($token) || !is_array($data) || !isset($data['records']) || !is_array($data['records'])) {
        respond(400, ['ok' => false, 'error' => 'invalid_payload']);
    }

    if (!is_writable($dataDir)) {
        respond(500, ['ok' => false, 'error' => 'data_dir_not_writable']);
    }

    $file = $dataDir . DIRECTORY_SEPARATOR . $token . '.json';
    $encoded = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false || strlen($encoded) > 1048576) {
        respond(400, ['ok' => false, 'error' => 'encode_error']);
    }

    $written = @file_put_contents($file, $encoded, LOCK_EX);
    if ($written === false) {
        respond(500, ['ok' => false, 'error' => 'write_failed']);
    }

    respond(200, ['ok' => true, 'bytes' => $written]);
}

respond(405, ['ok' => false, 'error' => 'method_not_allowed']);
