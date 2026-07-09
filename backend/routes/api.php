<?php

use App\Http\Controllers\Api\BackupRecordController;
use App\Http\Controllers\Api\ContractController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DeploymentController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\IncidentController;
use App\Http\Controllers\Api\MaintenanceWindowController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PortOneStoreController;
use App\Http\Controllers\Api\RunbookController;
use App\Http\Controllers\Api\ServerController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\SiteAccessController;
use App\Http\Controllers\Api\SiteConfigController;
use App\Http\Controllers\Api\SiteController;
use App\Http\Controllers\Api\StorageBucketController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->get('/user', function (Request $request) {
    return $request->user();
});

Route::get('/ping', function () {
    return response()->json([
        'message' => 'pong',
        'app' => config('app.name'),
        'framework' => 'Laravel '.app()->version(),
        'time' => now()->toIso8601String(),
    ]);
});

Route::get('/dashboard/summary', [DashboardController::class, 'summary']);

Route::apiResource('sites', SiteController::class);
Route::post('sites/{site}/check', [SiteController::class, 'check']);
Route::get('sites/{site}/logs', [SiteController::class, 'logs']);
Route::post('sites/{site}/logs/dismiss', [SiteController::class, 'dismissLog']);
Route::post('sites/{site}/test-agent', [SiteController::class, 'testAgent']);
Route::get('sites/{site}/agent-credentials', [SiteController::class, 'agentCredentials']);
Route::patch('sites/{site}/agent-credentials', [SiteController::class, 'updateAgentCredentials']);
Route::get('sites/{site}/site-config-credentials', [SiteController::class, 'siteConfigCredentials']);

Route::get('sites/{site}/access', [SiteAccessController::class, 'show']);
Route::patch('sites/{site}/access', [SiteAccessController::class, 'updatePolicy']);
Route::post('sites/{site}/access/ips', [SiteAccessController::class, 'storeIp']);
Route::put('sites/{site}/access/ips/{ipId}', [SiteAccessController::class, 'updateIp']);
Route::patch('sites/{site}/access/ips/{ipId}/policy', [SiteAccessController::class, 'updateIpPolicy']);
Route::delete('sites/{site}/access/ips/{ipId}', [SiteAccessController::class, 'destroyIp']);
Route::delete('sites/{site}/access/foreign-ips', [SiteAccessController::class, 'purgeForeignIps']);

Route::apiResource('incidents', IncidentController::class);
Route::apiResource('documents', DocumentController::class);
Route::apiResource('maintenance-windows', MaintenanceWindowController::class)->except(['show']);
Route::apiResource('runbooks', RunbookController::class)->except(['show']);
Route::apiResource('contracts', ContractController::class)->except(['show']);
Route::apiResource('backup-records', BackupRecordController::class)->only(['index', 'store', 'destroy']);
Route::apiResource('deployments', DeploymentController::class)->only(['index', 'store', 'destroy']);
Route::apiResource('servers', ServerController::class)->except(['show']);

Route::get('/storage-buckets/usage-summary', [StorageBucketController::class, 'usageSummary']);
Route::get('/storage-buckets/{storage_bucket}/usage', [StorageBucketController::class, 'usage']);
Route::apiResource('storage-buckets', StorageBucketController::class)->except(['show']);

Route::get('/settings', [SettingController::class, 'index']);
Route::put('/settings', [SettingController::class, 'update']);
Route::post('/settings/branding', [SettingController::class, 'uploadBranding']);

Route::apiResource('portone-stores', PortOneStoreController::class)->except(['show']);

Route::middleware('site.token')->group(function () {
    Route::get('/site-config/portone', [SiteConfigController::class, 'portone']);
});

Route::get('/notifications', [NotificationController::class, 'index']);
Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
Route::delete('/notifications/{notification}', [NotificationController::class, 'destroy']);
Route::get('/notification-rules', [NotificationController::class, 'rules']);
Route::post('/notification-rules', [NotificationController::class, 'storeRule']);
Route::put('/notification-rules/{notificationRule}', [NotificationController::class, 'updateRule']);
Route::delete('/notification-rules/{notificationRule}', [NotificationController::class, 'destroyRule']);

Route::apiResource('users', UserController::class)->except(['show']);
