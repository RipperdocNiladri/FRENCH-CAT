<?php
declare(strict_types=1);

namespace FrenchCat\Mail;

use RuntimeException;

final class EmailTemplates
{
    public static function verification(
        string $recipientName,
        string $verificationUrl,
        int $expiresInMinutes,
        string $logoUrl = ''
    ): array {
        return self::actionMessage(
            'Confirm your FRENCH CAT email address',
            'Verify your email address',
            'Use the button below to verify your email address and finish setting up your account.',
            'Verify email address',
            $verificationUrl,
            $expiresInMinutes,
            $recipientName,
            $logoUrl,
            'If you did not create a FRENCH CAT account, you can ignore this email.'
        );
    }

    public static function passwordReset(
        string $recipientName,
        string $resetUrl,
        int $expiresInMinutes,
        string $logoUrl = ''
    ): array {
        return self::actionMessage(
            'Reset your FRENCH CAT password',
            'Reset your password',
            'We received a request to reset the password for your FRENCH CAT account.',
            'Reset password',
            $resetUrl,
            $expiresInMinutes,
            $recipientName,
            $logoUrl,
            'If you did not request a password reset, ignore this email. Your password will not change.'
        );
    }

    public static function passwordChanged(string $recipientName, string $logoUrl = ''): array
    {
        $name = trim($recipientName) !== '' ? trim($recipientName) : 'there';
        $html = self::layout(
            '<h1 style="margin:0 0 20px;font-size:26px;line-height:1.3;color:#0f172a;">Your password was changed</h1>' .
            '<p style="margin:0 0 16px;">Hello ' . self::escape($name) . ',</p>' .
            '<p style="margin:0 0 16px;">The password for your FRENCH CAT account was changed successfully.</p>' .
            '<p style="margin:0;">If you did not make this change, contact the FRENCH CAT team immediately and secure your account.</p>',
            $logoUrl
        );

        return [
            'subject' => 'Your FRENCH CAT password was changed',
            'html' => $html,
            'text' => "Hello {$name},\n\nThe password for your FRENCH CAT account was changed successfully.\n\n" .
                'If you did not make this change, contact the FRENCH CAT team immediately and secure your account.',
        ];
    }

    private static function actionMessage(
        string $subject,
        string $heading,
        string $intro,
        string $buttonLabel,
        string $actionUrl,
        int $expiresInMinutes,
        string $recipientName,
        string $logoUrl,
        string $notice
    ): array {
        if ($expiresInMinutes < 1) {
            throw new RuntimeException('Email expiration must be positive.');
        }
        self::validateActionUrl($actionUrl);

        $name = trim($recipientName) !== '' ? trim($recipientName) : 'there';
        $escapedUrl = self::escape($actionUrl);
        $html = self::layout(
            '<h1 style="margin:0 0 20px;font-size:26px;line-height:1.3;color:#0f172a;">' . self::escape($heading) . '</h1>' .
            '<p style="margin:0 0 16px;">Hello ' . self::escape($name) . ',</p>' .
            '<p style="margin:0 0 24px;">' . self::escape($intro) . '</p>' .
            '<p style="margin:0 0 24px;text-align:center;">' .
            '<a href="' . $escapedUrl . '" style="display:inline-block;padding:14px 24px;border-radius:8px;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;">' .
            self::escape($buttonLabel) . '</a></p>' .
            '<p style="margin:0 0 16px;color:#475569;">This link expires in ' . $expiresInMinutes . ' minutes. ' .
            self::escape($notice) . '</p>' .
            '<p style="margin:0;color:#64748b;font-size:13px;">If the button does not work, copy and paste this address into your browser:<br>' .
            '<a href="' . $escapedUrl . '" style="color:#2563eb;word-break:break-all;">' . $escapedUrl . '</a></p>',
            $logoUrl
        );

        $text = "Hello {$name},\n\n{$intro}\n\n{$buttonLabel}: {$actionUrl}\n\n" .
            "This link expires in {$expiresInMinutes} minutes. {$notice}";

        return ['subject' => $subject, 'html' => $html, 'text' => $text];
    }

    private static function layout(string $content, string $logoUrl): string
    {
        $logo = self::safeLogoUrl($logoUrl);
        $brand = $logo !== ''
            ? '<img src="' . self::escape($logo) . '" width="168" alt="FRENCH CAT" style="display:block;width:168px;max-width:100%;height:auto;border:0;">'
            : '<span style="font-size:20px;font-weight:800;letter-spacing:1.2px;color:#ffffff;">FRENCH CAT</span>';

        return '<!doctype html><html lang="en"><head><meta charset="utf-8">' .
            '<meta name="viewport" content="width=device-width,initial-scale=1">' .
            '<meta name="color-scheme" content="light">' .
            '<style>@media only screen and (max-width:600px){.email-card{padding:24px!important}.email-shell{padding:16px!important}}</style>' .
            '</head><body style="margin:0;padding:0;background:#f3f7ff;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' .
            '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f7ff;">' .
            '<tr><td class="email-shell" align="center" style="padding:36px 16px;">' .
            '<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0;">' .
            '<tr><td style="padding:22px 28px;background:#10172a;border-radius:14px 14px 0 0;">' . $brand . '</td></tr>' .
            '<tr><td class="email-card" style="padding:36px;background:#ffffff;border:1px solid #e2e8f0;border-top:0;">' . $content . '</td></tr>' .
            '<tr><td style="padding:20px 24px;text-align:center;color:#64748b;font-size:12px;line-height:1.6;">' .
            'FRENCH CAT account security<br>This is an automated message; replies may not be monitored.' .
            '</td></tr></table></td></tr></table></body></html>';
    }

    private static function validateActionUrl(string $url): void
    {
        $parts = parse_url($url);
        if (!filter_var($url, FILTER_VALIDATE_URL) || !\is_array($parts) || empty($parts['host'])) {
            throw new RuntimeException('Email action URL is invalid.');
        }

        $scheme = strtolower(isset($parts['scheme']) ? $parts['scheme'] : '');
        $environment = strtolower((string) self::environmentValue('ENVIRONMENT'));
        $isLocalDevelopment = $environment !== 'production'
            && \in_array(strtolower($parts['host']), ['localhost', '127.0.0.1', '[::1]'], true);
        if ($scheme !== 'https' && !($scheme === 'http' && $isLocalDevelopment)) {
            throw new RuntimeException('Email action URL must use HTTPS.');
        }
        if (isset($parts['user']) || isset($parts['pass'])) {
            throw new RuntimeException('Email action URL is invalid.');
        }
    }

    private static function safeLogoUrl(string $url): string
    {
        if ($url === '') {
            return '';
        }
        $parts = parse_url($url);
        if (!filter_var($url, FILTER_VALIDATE_URL) || !\is_array($parts) || empty($parts['host'])) {
            return '';
        }
        $scheme = strtolower(isset($parts['scheme']) ? $parts['scheme'] : '');
        if ($scheme !== 'https') {
            return '';
        }

        return $url;
    }

    private static function environmentValue(string $key): ?string
    {
        $value = getenv($key);
        if ($value !== false) {
            return (string) $value;
        }
        if (isset($_SERVER[$key]) && \is_string($_SERVER[$key])) {
            return $_SERVER[$key];
        }
        if (isset($_ENV[$key]) && \is_string($_ENV[$key])) {
            return $_ENV[$key];
        }

        return null;
    }

    private static function escape(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
