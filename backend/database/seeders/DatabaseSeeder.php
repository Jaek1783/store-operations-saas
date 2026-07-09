<?php

namespace Database\Seeders;

use App\Models\Contract;
use App\Models\Document;
use App\Models\MaintenanceWindow;
use App\Models\NotificationRule;
use App\Models\Runbook;
use App\Models\Server;
use App\Models\Setting;
use App\Models\Site;
use App\Models\StorageBucket;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@wormsbro.store'],
            ['name' => '관리자', 'password' => Hash::make('password'), 'role' => 'admin']
        );

        $defaults = [
            'console_name' => 'WormsBro 관리 콘솔',
            'timezone' => 'Asia/Seoul',
            'log_retention_days' => '90',
            'theme' => 'system',
        ];
        foreach ($defaults as $key => $value) {
            Setting::updateOrCreate(['key' => $key], ['value' => $value]);
        }

        NotificationRule::updateOrCreate(
            ['type' => 'ssl_expiry'],
            ['name' => 'SSL 만료 알림', 'config' => ['days' => 30], 'enabled' => true]
        );
        NotificationRule::updateOrCreate(
            ['type' => 'site_offline'],
            ['name' => '사이트 오프라인 알림', 'config' => [], 'enabled' => true]
        );
        NotificationRule::updateOrCreate(
            ['type' => 'score_low'],
            ['name' => '종합 점수 저하 알림', 'config' => ['threshold' => 50], 'enabled' => true]
        );

        if (Server::count() === 0) {
            Server::create(['name' => 'Web-01', 'host' => '10.0.1.10', 'type' => 'virtual', 'status' => 'online', 'region' => 'ap-northeast-2']);
            Server::create(['name' => 'DB-01', 'host' => '10.0.1.20', 'type' => 'cloud', 'status' => 'online', 'region' => 'ap-northeast-2']);
        }

        if (Runbook::count() === 0) {
            Runbook::create([
                'title' => '사이트 장애 대응 절차',
                'category' => 'incident',
                'content' => "1. 사이트 상태 확인\n2. 로그 조회\n3. 에스컬레이션 연락\n4. 복구 후 사후 분석",
            ]);
        }

        if (MaintenanceWindow::count() === 0) {
            MaintenanceWindow::create([
                'title' => '정기 DB 유지보수',
                'description' => '인덱스 최적화 및 백업 검증',
                'starts_at' => now()->addDays(7)->setTime(2, 0),
                'ends_at' => now()->addDays(7)->setTime(4, 0),
                'status' => 'scheduled',
            ]);
        }

        if (Contract::count() === 0) {
            Contract::create([
                'name' => 'AWS 호스팅',
                'vendor' => 'Amazon Web Services',
                'amount' => 150000,
                'currency' => 'KRW',
                'starts_at' => now()->subMonths(6),
                'ends_at' => now()->addMonths(6),
                'renewal_alert_days' => 30,
            ]);
        }

        if (Document::count() === 0) {
            Document::create([
                'title' => '시스템 아키텍처 개요',
                'category' => 'design',
                'content' => 'Laravel API + Next.js 프론트엔드 + 원격 에이전트 구조',
                'version' => '1.0',
            ]);
        }

        $bsblSite = Site::where('url', 'like', '%brush-blending%')->first();

        StorageBucket::updateOrCreate(
            ['bucket_name' => 'bsbl-images'],
            [
                'name' => 'Brush Blending 이미지',
                'provider' => 'r2',
                'account_id' => '5e65187305bd781e92d2942893124f5b',
                'endpoint' => 'https://5e65187305bd781e92d2942893124f5b.r2.cloudflarestorage.com',
                'public_url' => 'https://pub-3586d9138d6646cca63b59a59368b2ff.r2.dev',
                'site_id' => $bsblSite?->id,
            ]
        );
    }
}
