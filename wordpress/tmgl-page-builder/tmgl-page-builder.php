<?php
/**
 * Plugin Name: TMGL Page Builder Fields
 * Description: Optional ACF layouts for TMGL global /portal/:slug pages. Does not change existing templates or content.
 * Version: 1.2.0
 * Requires PHP: 7.4
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('acf/init', function () {
    if (!function_exists('acf_add_local_field_group')) {
        return;
    }
    $path = __DIR__ . '/group_tmgl_page_builder.json';
    $group = json_decode(file_get_contents($path), true);
    if (is_array($group) && isset($group['key'], $group['fields'])) {
        acf_add_local_field_group($group);
    }
});

add_action('admin_notices', function () {
    if (current_user_can('activate_plugins') && !class_exists('acf_pro')) {
        echo '<div class="notice notice-warning"><p>TMGL Page Builder requires ACF PRO (Flexible Content and Repeater fields).</p></div>';
    }
});

require_once __DIR__ . '/evidence-maps-about-editor.php';
