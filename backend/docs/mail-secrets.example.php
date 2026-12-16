<?php
declare(strict_types=1);

return [
    'SMTP_HOST' => 'smtp.gmail.com',
    'SMTP_PORT' => 587,
    'SMTP_USE_TLS' => true,
    'SMTP_USERNAME' => 'your-gmail-address@gmail.com',
    'SMTP_PASSWORD' => 'your-google-app-password',
    'SMTP_FROM_EMAIL' => 'your-gmail-address@gmail.com',
    'MAIL_FROM_ADDRESS' => 'your-gmail-address@gmail.com',
    'MAIL_FROM_NAME' => 'FRENCH CAT',
    'MAIL_LOGO_URL' => 'https://your-site.example/assets/light_logo.png',
    'SMTP_TEST_TO' => 'controlled-test-recipient@example.com',
    'SMTP_DIAGNOSTIC_TOKEN' => 'replace-with-a-long-random-token',
    'ENVIRONMENT' => 'production',
];
