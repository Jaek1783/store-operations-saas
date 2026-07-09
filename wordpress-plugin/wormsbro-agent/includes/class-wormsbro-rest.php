<?php

declare(strict_types=1);

if (! defined('ABSPATH')) {
    exit;
}

final class WormsBro_Agent_REST
{
    public static function init(): void
    {
        add_action('rest_api_init', [self::class, 'register_routes']);
    }

    public static function register_routes(): void
    {
        register_rest_route('wormsbro/v1', '/agent', [
            'methods' => WP_REST_Server::ALLMETHODS,
            'callback' => static fn () => self::handle(''),
            'permission_callback' => [WormsBro_Agent_Auth::class, 'verify_request'],
        ]);

        register_rest_route('wormsbro/v1', '/agent/(?P<subpath>.+)', [
            'methods' => WP_REST_Server::ALLMETHODS,
            'callback' => static fn (WP_REST_Request $request) => self::handle((string) $request->get_param('subpath')),
            'permission_callback' => [WormsBro_Agent_Auth::class, 'verify_request'],
        ]);
    }

    private static function handle(string $subpath): WP_REST_Response
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $body = in_array($method, ['POST', 'PUT', 'PATCH'], true)
            ? json_decode((string) file_get_contents('php://input'), true)
            : null;
        $body = is_array($body) ? $body : null;

        $result = WormsBro_Agent_Handlers::dispatch($method, $subpath, $body);
        $status = 200;

        if (isset($result['message']) && ! isset($result['data']) && ! isset($result['ok']) && ($result['status'] ?? '') === 'error') {
            $status = 422;
        }

        return new WP_REST_Response($result, $status);
    }
}
