<?php
declare(strict_types=1);

namespace FrenchCat\Mail;

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use RuntimeException;
use Throwable;

require_once __DIR__ . '/../vendor/PHPMailer/phpmailer/src/Exception.php';
require_once __DIR__ . '/../vendor/PHPMailer/phpmailer/src/PHPMailer.php';
require_once __DIR__ . '/../vendor/PHPMailer/phpmailer/src/SMTP.php';
require_once __DIR__ . '/EmailTemplates.php';

final class MailResult
{
    private $success;
    private $errorCode;
    private $smtpStatusCode;
    private $status;

    private function __construct(bool $success, string $status, ?string $errorCode, ?int $smtpStatusCode)
    {
        $this->success = $success;
        $this->status = $status;
        $this->errorCode = $errorCode;
        $this->smtpStatusCode = $smtpStatusCode;
    }

    public static function accepted(?int $smtpStatusCode = null): self
    {
        return new self(true, 'smtp_accepted', null, $smtpStatusCode);
    }

    public static function authenticated(?int $smtpStatusCode = null): self
    {
        return new self(true, 'smtp_authenticated', null, $smtpStatusCode);
    }

    public static function failed(string $errorCode, ?int $smtpStatusCode = null): self
    {
        return new self(false, 'failed', $errorCode, $smtpStatusCode);
    }

    public function isSuccessful(): bool
    {
        return $this->success;
    }

    public function toArray(): array
    {
        if ($this->success) {
            $result = [
                'success' => true,
                'status' => $this->status,
                'message' => $this->status === 'smtp_authenticated'
                    ? 'SMTP connection and authentication succeeded; no email was sent.'
                    : 'The SMTP server accepted the message. This does not confirm delivery to the inbox.',
            ];
        } else {
            $messages = [
                'invalid_recipient' => 'The configured test recipient is not a valid email address.',
                'invalid_message' => 'The email subject is invalid.',
                'mail_not_configured' => 'SMTP configuration is missing or invalid.',
                'smtp_password_provider_mismatch' => 'The configured password belongs to Brevo. Gmail requires a Google App Password.',
                'sender_account_mismatch' => 'For Gmail SMTP, the sender address must match the authenticated Gmail account.',
                'smtp_auth_rejected' => 'Gmail rejected SMTP authentication. Check the Gmail address and App Password.',
                'smtp_deferred' => 'The SMTP server temporarily deferred the message. Try again later.',
                'smtp_rejected' => 'The SMTP server rejected the message. Check the sender and account restrictions.',
                'smtp_tls_failed' => 'STARTTLS failed. Check the PHP OpenSSL extension and network connection.',
                'smtp_connection_failed' => 'Could not connect to the configured SMTP server.',
                'smtp_delivery_failed' => 'PHPMailer could not send the message.',
            ];
            $result = [
                'success' => false,
                'status' => 'failed',
                'error' => [
                    'code' => $this->errorCode ?? 'smtp_delivery_failed',
                    'message' => $messages[$this->errorCode ?? ''] ?? 'Email sending failed.',
                ],
            ];
        }

        if ($this->smtpStatusCode !== null) {
            $result['smtp_status_code'] = $this->smtpStatusCode;
        }

        return $result;
    }
}

final class MailConfigurationException extends RuntimeException
{
    private $safeErrorCode;

    public function __construct(string $safeErrorCode)
    {
        parent::__construct($safeErrorCode);
        $this->safeErrorCode = $safeErrorCode;
    }

    public function getSafeErrorCode(): string
    {
        return $this->safeErrorCode;
    }
}

final class Mailer
{
    private const DEFAULT_SMTP_HOST = 'smtp.gmail.com';
    private const SMTP_PORT = 587;
    private const CONFIG_KEYS = [
        'SMTP_HOST',
        'SMTP_PORT',
        'SMTP_USE_TLS',
        'SMTP_USERNAME',
        'SMTP_PASSWORD',
        'BREVO_SMTP_USERNAME',
        'BREVO_SMTP_PASSWORD',
        'MAIL_FROM_ADDRESS',
        'MAIL_FROM_NAME',
        'SMTP_FROM_EMAIL',
        'SMTP_FROM_NAME',
        'MAIL_LOGO_URL',
        'SMTP_TEST_TO',
        'SMTP_DIAGNOSTIC_TOKEN',
        'ENVIRONMENT',
    ];

    private $host;
    private $port;
    private $username;
    private $password;
    private $fromAddress;
    private $fromName;
    private $logoUrl;
    private $environment;

    private function __construct(array $config)
    {
        $this->host = self::firstValue($config, ['SMTP_HOST']) ?? self::DEFAULT_SMTP_HOST;
        $this->port = self::parsePort($config['SMTP_PORT'] ?? self::SMTP_PORT);
        $this->username = self::requiredValue($config, ['SMTP_USERNAME', 'BREVO_SMTP_USERNAME']);
        $this->password = self::requiredValue($config, ['SMTP_PASSWORD', 'BREVO_SMTP_PASSWORD']);
        $this->fromAddress = self::requiredValue($config, ['MAIL_FROM_ADDRESS', 'SMTP_FROM_EMAIL']);
        $this->fromName = self::firstValue($config, ['MAIL_FROM_NAME', 'SMTP_FROM_NAME']) ?? 'FRENCH CAT';
        $this->logoUrl = self::firstValue($config, ['MAIL_LOGO_URL']) ?? '';
        $this->environment = strtolower(self::firstValue($config, ['ENVIRONMENT']) ?? 'production');

        if (!preg_match('/^[A-Za-z0-9.-]+$/', $this->host) || $this->host[0] === '.' || substr($this->host, -1) === '.') {
            throw new MailConfigurationException('mail_not_configured');
        }

        if ($this->port !== self::SMTP_PORT || !self::isTruthy($config['SMTP_USE_TLS'] ?? 'true')) {
            throw new MailConfigurationException('mail_not_configured');
        }

        if (!filter_var($this->username, FILTER_VALIDATE_EMAIL)
            || !filter_var($this->fromAddress, FILTER_VALIDATE_EMAIL)
            || trim($this->fromName) === ''
            || preg_match('/[\r\n]/', $this->fromName)) {
            throw new MailConfigurationException('mail_not_configured');
        }

        if (strtolower($this->host) === self::DEFAULT_SMTP_HOST) {
            $this->password = preg_replace('/\s+/', '', trim($this->password));

            if (strcasecmp($this->username, $this->fromAddress) !== 0) {
                throw new MailConfigurationException('sender_account_mismatch');
            }

            if (preg_match('/^(xsmtpsib-|xkeysib-)/i', $this->password)) {
                throw new MailConfigurationException('smtp_password_provider_mismatch');
            }
        }
    }

    public static function fromEnvironment(): self
    {
        return new self(self::loadConfiguration());
    }

    public static function sendFromEnvironment(
        string $to,
        string $subject,
        string $textBody,
        string $htmlBody,
        ?string $replyTo = null
    ): MailResult {
        try {
            return self::fromEnvironment()->send($to, $subject, $htmlBody, $textBody, $replyTo);
        } catch (MailConfigurationException $exception) {
            return MailResult::failed($exception->getSafeErrorCode());
        } catch (Throwable $exception) {
            return MailResult::failed('mail_not_configured');
        }
    }

    public static function isDiagnosticRequestAuthorized(?string $providedToken): bool
    {
        try {
            $config = self::loadConfiguration();
        } catch (Throwable $exception) {
            return false;
        }

        if (self::isLocalDevelopmentConfig($config) && self::isLocalRequest()) {
            return true;
        }

        $expectedToken = self::firstValue($config, ['SMTP_DIAGNOSTIC_TOKEN']);
        return $expectedToken !== null
            && \strlen($expectedToken) >= 32
            && $providedToken !== null
            && $providedToken !== ''
            && hash_equals($expectedToken, $providedToken);
    }

    public static function sendConfiguredTestEmail(): MailResult
    {
        try {
            $config = self::loadConfiguration();
            $recipient = self::requiredValue($config, ['SMTP_TEST_TO']);
            if (!filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
                return MailResult::failed('invalid_recipient');
            }

            $mailer = new self($config);
            return $mailer->send(
                $recipient,
                'FRENCH CAT SMTP diagnostic',
                '<p>This is a one-time SMTP diagnostic message requested from the FRENCH CAT mail service.</p>',
                'This is a one-time SMTP diagnostic message requested from the FRENCH CAT mail service.'
            );
        } catch (MailConfigurationException $exception) {
            return MailResult::failed($exception->getSafeErrorCode());
        } catch (Throwable $exception) {
            return MailResult::failed('mail_not_configured');
        }
    }

    public function send(string $to, string $subject, string $htmlBody, string $textBody, ?string $replyTo = null): MailResult
    {
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)
            || $replyTo !== null && !filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
            return MailResult::failed('invalid_recipient');
        }
        if (trim($subject) === '' || preg_match('/[\r\n]/', $subject)) {
            return MailResult::failed('invalid_message');
        }

        if (!extension_loaded('openssl')) {
            return MailResult::failed('smtp_tls_failed');
        }

        $mail = null;
        try {
            $mail = $this->createMessage();
            $mail->addAddress($to);
            if ($replyTo !== null) {
                $mail->addReplyTo($replyTo);
            }
            $mail->Subject = $subject;
            $mail->Body = $htmlBody;
            $mail->AltBody = $textBody;

            if (!$mail->send()) {
                return self::failureFromMessage($mail);
            }

            return MailResult::accepted(self::smtpStatusCode($mail));
        } catch (Throwable $exception) {
            if ($mail instanceof PHPMailer) {
                $failure = self::failureFromMessage($mail, $exception);
                if ($failure !== null) {
                    return $failure;
                }
            }

            return MailResult::failed('smtp_delivery_failed');
        }
    }

    public function sendVerificationEmail(
        string $to,
        string $recipientName,
        string $verificationUrl,
        int $expiresInMinutes
    ): MailResult {
        $message = EmailTemplates::verification($recipientName, $verificationUrl, $expiresInMinutes, $this->logoUrl);
        return $this->send($to, $message['subject'], $message['html'], $message['text']);
    }

    public function sendPasswordResetEmail(
        string $to,
        string $recipientName,
        string $resetUrl,
        int $expiresInMinutes
    ): MailResult {
        $message = EmailTemplates::passwordReset($recipientName, $resetUrl, $expiresInMinutes, $this->logoUrl);
        return $this->send($to, $message['subject'], $message['html'], $message['text']);
    }

    public function sendPasswordChangedNotification(string $to, string $recipientName): MailResult
    {
        $message = EmailTemplates::passwordChanged($recipientName, $this->logoUrl);
        return $this->send($to, $message['subject'], $message['html'], $message['text']);
    }

    public function testConnection(): MailResult
    {
        if (!extension_loaded('openssl')) {
            return MailResult::failed('smtp_tls_failed');
        }

        $mail = null;
        try {
            $mail = $this->createMessage();
            if ($mail->smtpConnect()) {
                $mail->smtpClose();
                return MailResult::authenticated(self::smtpStatusCode($mail));
            }

            return self::failureFromMessage($mail);
        } catch (Throwable $exception) {
            if ($mail instanceof PHPMailer) {
                $failure = self::failureFromMessage($mail, $exception);
                if ($failure !== null) {
                    return $failure;
                }
            }

            return MailResult::failed('smtp_connection_failed');
        }
    }

    private function createMessage(): PHPMailer
    {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = $this->host;
        $mail->SMTPAuth = true;
        $mail->Username = $this->username;
        $mail->Password = $this->password;
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->SMTPAutoTLS = true;
        $mail->Port = $this->port;
        $mail->Timeout = 30;
        $mail->CharSet = PHPMailer::CHARSET_UTF8;
        $mail->isHTML(true);
        $mail->setFrom($this->fromAddress, $this->fromName);
        $mail->SMTPDebug = $this->isLocalDebugEnabled() ? SMTP::DEBUG_SERVER : SMTP::DEBUG_OFF;
        $mail->Debugoutput = function (string $message, int $level): void {
            if ($this->isLocalDebugEnabled()
                && $level === SMTP::DEBUG_SERVER
                && strpos($message, 'SERVER -> CLIENT:') === 0) {
                error_log('[PHPMailer SMTP server] ' . $this->redactDebugMessage($message));
            }
        };

        return $mail;
    }

    private function isLocalDebugEnabled(): bool
    {
        return $this->environment === 'development' && self::isLocalRequest();
    }

    private function redactDebugMessage(string $message): string
    {
        $message = str_replace(["\r", "\n"], ' ', $message);
        foreach ([$this->username, $this->password, $this->fromAddress] as $sensitiveValue) {
            if ($sensitiveValue !== '') {
                $message = str_replace($sensitiveValue, '[redacted]', $message);
            }
        }

        return preg_replace('/(AUTH(?:\s+\w+)?\s+)\S+/i', '$1[redacted]', $message) ?? '[SMTP response redacted]';
    }

    private static function failureFromMessage(PHPMailer $mail, ?Throwable $exception = null): ?MailResult
    {
        $smtp = $mail->getSMTPInstance();
        $error = $smtp->getError();
        $statusCode = isset($error['smtp_code']) && is_numeric($error['smtp_code'])
            ? (int) $error['smtp_code']
            : self::smtpStatusCode($mail);
        if ($statusCode !== null && $statusCode < 400) {
            $statusCode = null;
        }

        if ($statusCode === 534 || $statusCode === 535) {
            return MailResult::failed('smtp_auth_rejected', $statusCode);
        }
        if ($statusCode !== null && $statusCode >= 400 && $statusCode < 500) {
            return MailResult::failed('smtp_deferred', $statusCode);
        }
        if ($statusCode !== null && $statusCode >= 500) {
            return MailResult::failed('smtp_rejected', $statusCode);
        }

        if ($exception !== null) {
            $message = strtolower($exception->getMessage());
            if (strpos($message, 'starttls') !== false || strpos($message, 'openssl') !== false) {
                return MailResult::failed('smtp_tls_failed');
            }
            return MailResult::failed('smtp_connection_failed');
        }

        return MailResult::failed('smtp_delivery_failed');
    }

    private static function smtpStatusCode(PHPMailer $mail): ?int
    {
        $reply = $mail->getSMTPInstance()->getLastReply();
        return preg_match('/^\s*(\d{3})\b/', $reply, $matches) ? (int) $matches[1] : null;
    }

    private static function loadConfiguration(): array
    {
        $config = self::readLocalDotEnv();
        $privateConfig = self::readPrivateConfiguration();
        $runtimeConfig = self::readRuntimeEnvironment();

        return array_merge($config, $privateConfig, $runtimeConfig);
    }

    private static function readLocalDotEnv(): array
    {
        if (!self::isLocalRequest() || strtolower(self::runtimeValue('ENVIRONMENT') ?? '') === 'production') {
            return [];
        }

        $path = dirname(__DIR__) . DIRECTORY_SEPARATOR . '.env';
        $realPath = realpath($path);
        if ($realPath === false || !is_readable($realPath) || self::isInsideDocumentRoot($realPath)) {
            return [];
        }

        $lines = file($realPath, FILE_IGNORE_NEW_LINES);
        if ($lines === false) {
            return [];
        }

        $allowedKeys = array_fill_keys(self::CONFIG_KEYS, true);
        $config = [];
        foreach ($lines as $line) {
            if (!preg_match('/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/', $line, $matches)) {
                continue;
            }

            $key = $matches[1];
            if (!isset($allowedKeys[$key])) {
                continue;
            }

            $value = trim($matches[2]);
            if ($value !== '' && ($value[0] === '"' || $value[0] === "'")) {
                $quote = $value[0];
                if (substr($value, -1) !== $quote) {
                    continue;
                }
                $value = substr($value, 1, -1);
            } else {
                $value = preg_replace('/\s+#.*$/', '', $value) ?? $value;
                $value = trim($value);
            }

            $config[$key] = $value;
        }

        return $config;
    }

    private static function readPrivateConfiguration(): array
    {
        $path = self::runtimeValue('FRENCH_CAT_MAIL_CONFIG');
        $explicitPath = $path !== null;
        if (!$explicitPath) {
            $documentRoot = $_SERVER['DOCUMENT_ROOT'] ?? '';
            if ($documentRoot === '') {
                return [];
            }
            $path = dirname($documentRoot) . DIRECTORY_SEPARATOR . 'french-cat-mail-secrets.php';
        }

        $realPath = realpath($path);
        if ($realPath === false && !$explicitPath) {
            return [];
        }
        if ($realPath === false || !is_file($realPath) || !is_readable($realPath) || self::isInsideDocumentRoot($realPath)) {
            throw new MailConfigurationException('mail_not_configured');
        }

        try {
            $values = require $realPath;
        } catch (Throwable $exception) {
            throw new MailConfigurationException('mail_not_configured');
        }

        if (!\is_array($values)) {
            throw new MailConfigurationException('mail_not_configured');
        }

        return array_intersect_key($values, array_fill_keys(self::CONFIG_KEYS, true));
    }

    private static function readRuntimeEnvironment(): array
    {
        $config = [];
        foreach (array_merge(self::CONFIG_KEYS, ['FRENCH_CAT_MAIL_CONFIG']) as $key) {
            $value = self::runtimeValue($key);
            if ($value !== null && $value !== '') {
                $config[$key] = $value;
            }
        }

        return $config;
    }

    private static function runtimeValue(string $key): ?string
    {
        $value = getenv($key);
        if ($value === false && isset($_SERVER[$key])) {
            $value = $_SERVER[$key];
        }
        if ($value === false && isset($_ENV[$key])) {
            $value = $_ENV[$key];
        }

        return \is_string($value) && $value !== '' ? $value : null;
    }

    private static function isLocalRequest(): bool
    {
        if (PHP_SAPI === 'cli') {
            return true;
        }

        return \in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true);
    }

    private static function isLocalDevelopmentConfig(array $config): bool
    {
        return strtolower(self::firstValue($config, ['ENVIRONMENT']) ?? '') === 'development';
    }

    private static function isInsideDocumentRoot(string $path): bool
    {
        $documentRoot = $_SERVER['DOCUMENT_ROOT'] ?? '';
        $realDocumentRoot = $documentRoot !== '' ? realpath($documentRoot) : false;
        if ($realDocumentRoot === false) {
            return false;
        }

        $root = rtrim(str_replace('\\', '/', $realDocumentRoot), '/') . '/';
        $candidate = str_replace('\\', '/', $path);
        return strncasecmp($candidate, $root, \strlen($root)) === 0;
    }

    private static function parsePort($port): int
    {
        if (!is_numeric($port) || (int) $port !== self::SMTP_PORT) {
            throw new MailConfigurationException('mail_not_configured');
        }

        return (int) $port;
    }

    private static function isTruthy($value): bool
    {
        return \in_array(strtolower(trim((string) $value)), ['1', 'true', 'yes', 'on'], true);
    }

    private static function requiredValue(array $config, array $keys): string
    {
        $value = self::firstValue($config, $keys);
        if ($value === null || trim($value) === '') {
            throw new MailConfigurationException('mail_not_configured');
        }

        return trim($value);
    }

    private static function firstValue(array $config, array $keys): ?string
    {
        foreach ($keys as $key) {
            if (isset($config[$key]) && \is_scalar($config[$key]) && trim((string) $config[$key]) !== '') {
                return (string) $config[$key];
            }
        }

        return null;
    }
}
