<?php
// CORS für lokale Entwicklung / andere Origins erlauben
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Preflight-Anfrage
    exit;
}

$file = __DIR__ . '/slideshow-settings.json';

if (!file_exists($file)) {
    echo json_encode(new stdClass(), JSON_UNESCAPED_SLASHES);
    exit;
}

$content = file_get_contents($file);
if ($content === false) {
    http_response_code(500);
    echo json_encode(['error' => 'cannot read settings file']);
    exit;
}

echo $content;
