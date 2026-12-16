<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
http_response_code(410);
echo json_encode([
    'ok' => false,
    'error' => 'This legacy payment endpoint is retired. Use the FastAPI hosted-checkout endpoint.',
]);
