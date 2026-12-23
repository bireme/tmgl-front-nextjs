<?php
/**
 * Plugin Name: TMGL — Evidence Maps About starter
 * Description: Prepopulates the global About page when first composed with ACF.
 */
defined('ABSPATH') || exit;

// Start a newly configured About page with editable rows in the ACF editor.
add_filter('acf/prepare_field/key=field_tmgl_pb_editor_page_components', function ($field) {
    global $post;
    if (!$post instanceof WP_Post || $post->post_type !== 'page'
        || get_page_uri($post) !== 'evidence-maps/about' || !empty($field['value'])
        || metadata_exists('post', $post->ID, 'page_components')) {
        return $field;
    }
    $rows = json_decode(file_get_contents(__DIR__ . '/evidence-maps-about-preset.json'), true);
    if (!is_array($rows)) return $field;

    // Flexible Content and Repeater render their raw admin values by field key.
    $keyed = function ($row, $fields) use (&$keyed) {
        $result = array();
        foreach ($fields as $sub) {
            if (!array_key_exists($sub['name'], $row)) continue;
            $value = $row[$sub['name']];
            if ($sub['type'] === 'repeater') {
                $value = array_map(function ($item) use ($sub, &$keyed) {
                    return $keyed($item, $sub['sub_fields']);
                }, $value);
            } elseif ($sub['type'] === 'group') {
                $value = $keyed($value, $sub['sub_fields']);
            }
            $result[$sub['key']] = $value;
        }
        return $result;
    };
    $layouts = array_column($field['layouts'], null, 'name');
    $values = array();
    foreach ($rows as $row) {
        $name = $row['acf_fc_layout'];
        if (isset($layouts[$name])) {
            $values[] = array('acf_fc_layout' => $name) + $keyed($row, $layouts[$name]['sub_fields']);
        }
    }
    $field['value'] = $values;
    return $field;
});
