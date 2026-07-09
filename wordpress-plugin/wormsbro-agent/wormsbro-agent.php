<?php
/**
 * Plugin Name: WormsBro Agent
 * Plugin URI: https://wormsbro.store
 * Description: WormsBro 모니터링 콘솔과 연동하는 사이트 에이전트. API KEY를 저장하면 트래픽·로그·헬스체크 API를 제공합니다.
 * Version: 1.0.0
 * Author: WormsBro
 * Requires at least: 5.8
 * Requires PHP: 8.0
 * Text Domain: wormsbro-agent
 */

declare(strict_types=1);

if (! defined('ABSPATH')) {
    exit;
}

define('WORMSBRO_AGENT_VERSION', '1.0.0');
define('WORMSBRO_AGENT_PLUGIN_FILE', __FILE__);
define('WORMSBRO_AGENT_PLUGIN_DIR', plugin_dir_path(__FILE__));

require_once WORMSBRO_AGENT_PLUGIN_DIR.'includes/class-wormsbro-auth.php';
require_once WORMSBRO_AGENT_PLUGIN_DIR.'includes/class-wormsbro-handlers.php';
require_once WORMSBRO_AGENT_PLUGIN_DIR.'includes/class-wormsbro-rest.php';
require_once WORMSBRO_AGENT_PLUGIN_DIR.'includes/class-wormsbro-admin.php';

add_action('plugins_loaded', static function (): void {
    WormsBro_Agent_Admin::init();
    WormsBro_Agent_REST::init();
});

register_activation_hook(__FILE__, static function (): void {
    if (get_option('wormsbro_agent_api_key', '') === '') {
        return;
    }
    flush_rewrite_rules();
});

register_deactivation_hook(__FILE__, static function (): void {
    flush_rewrite_rules();
});
