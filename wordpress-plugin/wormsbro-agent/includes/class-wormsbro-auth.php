<?php

declare(strict_types=1);

if (! defined('ABSPATH')) {
    exit;
}

final class WormsBro_Agent_Auth
{
    public const OPTION_API_KEY = 'wormsbro_agent_api_key';

    public static function get_api_key(): string
    {
        return (string) get_option(self::OPTION_API_KEY, '');
    }

    public static function verify_request(): bool
    {
        $expected = self::get_api_key();
        if ($expected === '') {
            return false;
        }

        $token = self::bearer_token();

        return $token !== '' && hash_equals($expected, $token);
    }

    public static function bearer_token(): string
    {
        $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';

        if ($auth === '' && function_exists('getallheaders')) {
            $headers = getallheaders();
            if (is_array($headers)) {
                $auth = $headers['Authorization'] ?? $headers['authorization'] ?? '';
            }
        }

        if (is_string($auth) && stripos($auth, 'Bearer ') === 0) {
            return trim(substr($auth, 7));
        }

        return '';
    }
}
