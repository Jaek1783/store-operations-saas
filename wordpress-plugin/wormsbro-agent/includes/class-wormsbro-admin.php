<?php

declare(strict_types=1);

if (! defined('ABSPATH')) {
    exit;
}

final class WormsBro_Agent_Admin
{
    public static function init(): void
    {
        add_action('admin_menu', [self::class, 'register_menu']);
        add_action('admin_init', [self::class, 'register_settings']);
    }

    public static function register_menu(): void
    {
        add_options_page(
            'WormsBro Agent',
            'WormsBro Agent',
            'manage_options',
            'wormsbro-agent',
            [self::class, 'render_page']
        );
    }

    public static function register_settings(): void
    {
        register_setting('wormsbro_agent', WormsBro_Agent_Auth::OPTION_API_KEY, [
            'type' => 'string',
            'sanitize_callback' => static fn ($value) => trim(sanitize_text_field((string) $value)),
            'default' => '',
        ]);

        register_setting('wormsbro_agent', 'wormsbro_access_log', [
            'type' => 'string',
            'sanitize_callback' => static fn ($value) => trim(sanitize_text_field((string) $value)),
            'default' => '',
        ]);

        add_settings_section(
            'wormsbro_agent_main',
            '에이전트 연동',
            static function (): void {
            echo '<p>WormsBro → <strong>API·외부 연동 관리</strong>에서 생성된 <strong>에이전트 API KEY</strong>를 입력하세요.</p>';
            },
            'wormsbro-agent'
        );

        add_settings_field(
            'wormsbro_agent_api_key',
            '에이전트 API KEY',
            [self::class, 'render_api_key_field'],
            'wormsbro-agent',
            'wormsbro_agent_main'
        );

        add_settings_field(
            'wormsbro_access_log',
            'Access Log 경로 (선택)',
            [self::class, 'render_access_log_field'],
            'wormsbro-agent',
            'wormsbro_agent_main'
        );
    }

    public static function render_api_key_field(): void
    {
        $value = WormsBro_Agent_Auth::get_api_key();
        $agentUrl = rest_url('wormsbro/v1/agent');

        printf(
            '<input type="password" name="%s" value="%s" class="regular-text code" autocomplete="new-password" placeholder="WormsBro에서 생성한 API KEY" />',
            esc_attr(WormsBro_Agent_Auth::OPTION_API_KEY),
            esc_attr($value)
        );
        echo '<p class="description">WormsBro → API·외부 연동 관리에서 확인한 API KEY를 붙여넣으세요. (프로젝트 등록 시 자동 생성)</p>';
        echo '<p class="description"><strong>에이전트 URL:</strong> <code>'.esc_html($agentUrl).'</code></p>';
    }

    public static function render_access_log_field(): void
    {
        $value = (string) get_option('wormsbro_access_log', '');

        printf(
            '<input type="text" name="wormsbro_access_log" value="%s" class="regular-text code" placeholder="/var/log/nginx/access.log" />',
            esc_attr($value)
        );
        echo '<p class="description">트래픽 집계용 nginx/apache access log 경로 (서버에서 읽기 가능해야 합니다).</p>';
    }

    public static function render_page(): void
    {
        if (! current_user_can('manage_options')) {
            return;
        }

        ?>
        <div class="wrap">
            <h1>WormsBro Agent</h1>
            <?php if (isset($_GET['settings-updated'])) : ?>
                <div class="notice notice-success is-dismissible"><p>설정이 저장되었습니다.</p></div>
            <?php endif; ?>
            <form method="post" action="options.php">
                <?php
                settings_fields('wormsbro_agent');
                do_settings_sections('wormsbro-agent');
                submit_button('저장');
                ?>
            </form>
            <hr />
            <h2>연동 방법</h2>
            <ol style="max-width: 640px; line-height: 1.7;">
                <li>WormsBro → <strong>API·외부 연동 관리</strong> → 해당 WordPress 사이트 선택</li>
                <li>WormsBro → <strong>API·외부 연동 관리</strong>에서 API KEY 복사</li>
                <li>위 입력란에 붙여넣고 저장</li>
                <li>WormsBro에서 <strong>연결 테스트</strong> 실행</li>
            </ol>
        </div>
        <?php
    }
}
