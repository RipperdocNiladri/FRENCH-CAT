<?php
declare(strict_types=1);

use FrenchCat\Mail\Mailer;
use PHPMailer\PHPMailer\PHPMailer;

try {
    require_once __DIR__ . '/../includes/Mailer.php';
} catch (Throwable $exception) {
    error_log('SMTP diagnostic could not load its mail service: ' . get_class($exception));
    if (PHP_SAPI !== 'cli') {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(503);
        echo json_encode(['success' => false, 'error' => ['code' => 'diagnostic_unavailable']]);
    } else {
        fwrite(STDERR, 'SMTP diagnostic unavailable; mail service could not be loaded.' . PHP_EOL);
    }
    exit(1);
}

if (PHP_SAPI !== 'cli') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    $providedToken = $_SERVER['HTTP_X_SMTP_DIAGNOSTIC_TOKEN'] ?? null;
    if (!Mailer::isDiagnosticRequestAuthorized(is_string($providedToken) ? $providedToken : null)) {
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => ['code' => 'not_found']]);
        exit;
    }

    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        http_response_code(405);
        echo json_encode(['success' => false, 'error' => ['code' => 'method_not_allowed']]);
        exit;
    }

    $ratePath = sys_get_temp_dir() . DIRECTORY_SEPARATOR .
        'french-cat-smtp-' . hash('sha256', __DIR__) . '.lock';
    $rateFile = @fopen($ratePath, 'c+');
    if ($rateFile === false || !flock($rateFile, LOCK_EX)) {
        if (is_resource($rateFile)) {
            fclose($rateFile);
        }
        http_response_code(503);
        echo json_encode(['success' => false, 'error' => ['code' => 'diagnostic_unavailable']]);
        exit;
    }

    $lastRun = (int) stream_get_contents($rateFile);
    if ($lastRun > 0 && time() - $lastRun < 60) {
        flock($rateFile, LOCK_UN);
        fclose($rateFile);
        http_response_code(429);
        echo json_encode(['success' => false, 'error' => ['code' => 'rate_limited']]);
        exit;
    }

    ftruncate($rateFile, 0);
    rewind($rateFile);
    fwrite($rateFile, (string) time());
    fflush($rateFile);
    flock($rateFile, LOCK_UN);
    fclose($rateFile);
}

$result = Mailer::sendConfiguredTestEmail();
$response = $result->toArray();

if (PHP_SAPI === 'cli') {
    echo 'PHP: ' . PHP_VERSION . PHP_EOL;
    echo 'OpenSSL extension: ' . (extension_loaded('openssl') ? 'available' : 'missing') . PHP_EOL;
    echo 'PHPMailer loader: ' . (class_exists(PHPMailer::class) ? 'available' : 'failed') . PHP_EOL;
    if ($result->isSuccessful()) {
        echo 'Test email: SMTP accepted the message; inbox delivery is not confirmed.' . PHP_EOL;
        exit(0);
    }

    $error = $response['error'];
    fwrite(STDERR, 'Test email: not accepted (' . $error['code'] . '): ' . $error['message'] . PHP_EOL);
    if (isset($response['smtp_status_code'])) {
        fwrite(STDERR, 'SMTP status code: ' . $response['smtp_status_code'] . PHP_EOL);
    }
    exit(1);
}

if ($result->isSuccessful()) {
    http_response_code(200);
} elseif (in_array($response['error']['code'], ['mail_not_configured', 'smtp_password_provider_mismatch', 'sender_account_mismatch'], true)) {
    http_response_code(503);
} else {
    http_response_code(502);
}
echo json_encode($response, JSON_UNESCAPED_SLASHES);
