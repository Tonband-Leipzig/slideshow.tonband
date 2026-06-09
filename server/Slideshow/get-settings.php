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

$data = json_decode($content, true);
if (is_array($data)) {
    if (isset($data['imageUrl']) && is_string($data['imageUrl'])) {
        $u = $data['imageUrl'];
        if (strpos($u, '/tonband/uploads/') !== false && strpos($u, '/tonband/server/uploads/') === false) {
            $u = str_replace('/tonband/uploads/', '/tonband/server/uploads/', $u);
        }

        if (strpos($u, '/uploads/') !== false && strpos($u, '/server/uploads/') === false) {
            $u = str_replace('/uploads/', '/server/uploads/', $u);
        }

        while (strpos($u, '/server/server/') !== false) {
            $u = str_replace('/server/server/', '/server/', $u);
        }

        $data['imageUrl'] = $u;
    }

    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

echo $content;
