<?php

namespace App\Http\Middleware;

use App\Models\Site;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateSiteToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();

        if (! filled($token)) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $site = Site::query()
            ->where('is_active', true)
            ->where(function ($query) {
                $query->whereNotNull('site_config_token')
                    ->orWhereNotNull('api_token');
            })
            ->get()
            ->first(function (Site $candidate) use ($token) {
                if (filled($candidate->site_config_token) && hash_equals($candidate->site_config_token, $token)) {
                    return true;
                }

                // Laravel 등 기존 연동: site_config_token 미설정 시 api_token으로 PortOne API 인증 (하위 호환)
                return ! filled($candidate->site_config_token)
                    && filled($candidate->api_token)
                    && hash_equals($candidate->api_token, $token);
            });

        if (! $site) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $request->attributes->set('site', $site);

        return $next($request);
    }
}
