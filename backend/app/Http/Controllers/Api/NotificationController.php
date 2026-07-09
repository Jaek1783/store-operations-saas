<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\Models\NotificationRule;
use App\Models\Site;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(): JsonResponse
    {
        $stored = Notification::with('site')->latest()->get();
        $auto = $this->generateAutoNotifications();

        return response()->json([
            'data' => $stored->concat($auto)->sortByDesc('created_at')->values(),
        ]);
    }

    public function markRead(Notification $notification): JsonResponse
    {
        $notification->update(['read_at' => now()]);

        return response()->json(['data' => $notification->fresh('site')]);
    }

    public function destroy(Notification $notification): JsonResponse
    {
        $notification->delete();

        return response()->json(['message' => 'deleted']);
    }

    public function rules(): JsonResponse
    {
        return response()->json(['data' => NotificationRule::all()]);
    }

    public function storeRule(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|in:ssl_expiry,site_offline,score_low',
            'config' => 'nullable|array',
            'enabled' => 'nullable|boolean',
        ]);

        return response()->json(['data' => NotificationRule::create($validated)], 201);
    }

    public function updateRule(Request $request, NotificationRule $notificationRule): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'type' => 'sometimes|string|in:ssl_expiry,site_offline,score_low',
            'config' => 'nullable|array',
            'enabled' => 'nullable|boolean',
        ]);

        $notificationRule->update($validated);

        return response()->json(['data' => $notificationRule->fresh()]);
    }

    public function destroyRule(NotificationRule $notificationRule): JsonResponse
    {
        $notificationRule->delete();

        return response()->json(['message' => 'deleted']);
    }

    private function generateAutoNotifications(): \Illuminate\Support\Collection
    {
        $rules = NotificationRule::where('enabled', true)->get();
        $sites = Site::with('latestMetric')->get();
        $notifications = collect();

        foreach ($sites as $site) {
            if ($rules->contains('type', 'site_offline') && in_array($site->status, ['offline', 'degraded'])) {
                $notifications->push([
                    'id' => 'auto-offline-'.$site->id,
                    'title' => '사이트 상태 이상',
                    'message' => "{$site->name} 상태: {$site->status}",
                    'type' => 'alert',
                    'site_id' => $site->id,
                    'site' => $site,
                    'read_at' => null,
                    'created_at' => $site->last_checked_at ?? now(),
                    'auto' => true,
                ]);
            }

            $score = $site->latestMetric?->overall_score;
            $threshold = $rules->firstWhere('type', 'score_low')?->config['threshold'] ?? 50;
            if ($rules->contains('type', 'score_low') && $score !== null && $score < $threshold) {
                $notifications->push([
                    'id' => 'auto-score-'.$site->id,
                    'title' => '종합 점수 저하',
                    'message' => "{$site->name} 종합 점수: {$score}",
                    'type' => 'warning',
                    'site_id' => $site->id,
                    'site' => $site,
                    'read_at' => null,
                    'created_at' => $site->latestMetric->checked_at ?? now(),
                    'auto' => true,
                ]);
            }

            $ssl = $site->latestMetric?->errors['data']['ssl'] ?? null;
            $daysThreshold = $rules->firstWhere('type', 'ssl_expiry')?->config['days'] ?? 30;
            if ($rules->contains('type', 'ssl_expiry') && is_array($ssl) && ($ssl['days_left'] ?? 999) <= $daysThreshold) {
                $notifications->push([
                    'id' => 'auto-ssl-'.$site->id,
                    'title' => 'SSL 만료 임박',
                    'message' => "{$site->name} SSL 만료 {$ssl['days_left']}일 전",
                    'type' => 'warning',
                    'site_id' => $site->id,
                    'site' => $site,
                    'read_at' => null,
                    'created_at' => now(),
                    'auto' => true,
                ]);
            }
        }

        return $notifications;
    }
}
