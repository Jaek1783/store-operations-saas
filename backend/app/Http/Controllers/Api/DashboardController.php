<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BackupRecord;
use App\Models\Contract;
use App\Models\Deployment;
use App\Models\Incident;
use App\Models\MaintenanceWindow;
use App\Models\Notification;
use App\Models\Site;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function summary(): JsonResponse
    {
        $sites = Site::with('latestMetric')->get();

        $online = $sites->where('status', 'online')->count();
        $offline = $sites->where('status', 'offline')->count();
        $degraded = $sites->where('status', 'degraded')->count();

        $avgScore = $sites
            ->filter(fn ($s) => $s->latestMetric)
            ->avg(fn ($s) => $s->latestMetric->overall_score);

        $sslExpiring = $sites->filter(function ($site) {
            $ssl = $site->latestMetric?->errors['data']['ssl'] ?? null;
            if (! is_array($ssl) || ! ($ssl['enabled'] ?? false)) {
                return false;
            }

            return ($ssl['days_left'] ?? 999) <= 30;
        })->count();

        return response()->json([
            'data' => [
                'sites' => [
                    'total' => $sites->count(),
                    'online' => $online,
                    'offline' => $offline,
                    'degraded' => $degraded,
                ],
                'avg_score' => $avgScore ? round($avgScore, 1) : null,
                'ssl_expiring' => $sslExpiring,
                'open_incidents' => Incident::where('status', '!=', 'resolved')->count(),
                'unread_notifications' => Notification::whereNull('read_at')->count(),
                'upcoming_maintenance' => MaintenanceWindow::where('status', 'scheduled')
                    ->where('starts_at', '>', now())
                    ->count(),
                'contracts_expiring' => Contract::where('ends_at', '<=', now()->addDays(30))
                    ->where('ends_at', '>=', now())
                    ->count(),
                'recent_deployments' => Deployment::latest('deployed_at')->limit(5)->with('site')->get(),
                'recent_backups' => BackupRecord::latest('backed_up_at')->limit(5)->with('site')->get(),
            ],
        ]);
    }
}
