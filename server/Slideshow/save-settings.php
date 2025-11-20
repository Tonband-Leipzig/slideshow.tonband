<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Preflight-Anfrage für CORS
    exit;
}

// Optional: einfacher Schutz über ein Token (kannst du im Frontend per Query anhängen)
$secret = getenv('SLIDESHOW_SETTINGS_TOKEN');
$token  = $_GET['token'] ?? '';
if ($secret !== false && $secret !== '' && $token !== $secret) {
    http_response_code(403);
    echo json_encode(['error' => 'forbidden'], JSON_UNESCAPED_SLASHES);
    exit;
}

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);

if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['error' => 'invalid json'], JSON_UNESCAPED_SLASHES);
    exit;
}

$file = __DIR__ . '/slideshow-settings.json';
$tmp  = $file . '.tmp';

if (file_put_contents($tmp, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)) === false) {
    http_response_code(500);
    echo json_encode(['error' => 'cannot write temp settings file'], JSON_UNESCAPED_SLASHES);
    exit;
}

if (!rename($tmp, $file)) {
    http_response_code(500);
    echo json_encode(['error' => 'cannot move settings file'], JSON_UNESCAPED_SLASHES);
    exit;
}

echo json_encode(['ok' => true], JSON_UNESCAPED_SLASHES);
