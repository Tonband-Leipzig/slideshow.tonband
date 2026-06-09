<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Max-Age: 86400');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
header('Content-Type: application/json; charset=utf-8');

$folderUrl = $_GET['folder'] ?? '';
if (!$folderUrl) { http_response_code(400); echo json_encode(['error' => 'missing folder']); exit; }

$normalized = rtrim($folderUrl, "/");
$uploadsPos = stripos($normalized, '/uploads/');
if ($uploadsPos === false) { http_response_code(400); echo json_encode(['error' => 'folder must be under /uploads/']); exit; }

$rel = substr($normalized, $uploadsPos + strlen('/uploads/'));
$rel = str_replace(['..', "\0", "\n", "\r"], '', $rel);

// Uploads-Filesystem-Basis ermitteln (konfigurierbar)
$uploadsBaseFs = getenv('UPLOADS_FS_BASE');
if (!$uploadsBaseFs && file_exists(__DIR__ . '/config.php')) {
  // optionale Konfigurationsdatei kann $UPLOADS_FS_BASE setzen
  include __DIR__ . '/config.php';
  if (isset($UPLOADS_FS_BASE) && is_string($UPLOADS_FS_BASE)) {
    $uploadsBaseFs = $UPLOADS_FS_BASE;
  }
}
if (!$uploadsBaseFs) {
  // Fallback relativ zur Server-Struktur (eine Ebene höher befindet sich in vielen Setups 'uploads')
  $uploadsBaseFs = __DIR__ . '/../uploads';
}

$rootFs = realpath($uploadsBaseFs);
if ($rootFs === false || !is_dir($rootFs)) {
  http_response_code(500);
  echo json_encode(['error' => 'uploads base fs path invalid', 'base' => $uploadsBaseFs]);
  exit;
}

$fsPath = realpath($rootFs . '/' . ltrim($rel, '/'));
if ($fsPath === false || !is_dir($fsPath)) {
  http_response_code(404);
  echo json_encode(['error' => 'not found', 'path' => $rel]);
  exit;
}

// Bilder rekursiv einsammeln (unterstützt Jahres-Ordner mit Unterordnern)
$allowed = ['jpg','jpeg','png','gif','webp'];
$files = [];
$dirIt = new RecursiveDirectoryIterator($fsPath, FilesystemIterator::SKIP_DOTS);
$filterIt = new RecursiveCallbackFilterIterator($dirIt, function ($current) {
  $path = str_replace('\\', '/', $current->getPathname());
  if (stripos($path, '/preview/') !== false) {
    return false;
  }
  return true;
});
$rii = new RecursiveIteratorIterator($filterIt);
foreach ($rii as $file) {
  if ($file->isFile()) {
    $ext = strtolower(pathinfo($file->getFilename(), PATHINFO_EXTENSION));
    if (in_array($ext, $allowed, true)) {
      $files[] = $file->getPathname();
    }
  }
}
sort($files, SORT_NATURAL);

// Zu jeder Datei den relativen Pfad (zum gewählten Ordner) ermitteln und URL-codiert anhängen
$urls = [];
$prefixLen = strlen($fsPath);
foreach ($files as $absFile) {
  // relativer Pfad ab dem gewählten Ordner
  $relFile = ltrim(substr($absFile, $prefixLen), DIRECTORY_SEPARATOR);
  $segments = preg_split('/[\\\\\/]/', $relFile);
  $encoded = array_map(function($s){ return rawurlencode($s); }, $segments);
  $urls[] = $normalized . '/' . implode('/', $encoded);
}

echo json_encode($urls, JSON_UNESCAPED_SLASHES);