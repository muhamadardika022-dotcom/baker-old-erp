<?php

declare(strict_types=1);

$config = [
    'host' => getenv('BAKER_DB_HOST') ?: '127.0.0.1',
    'port' => getenv('BAKER_DB_PORT') ?: '3306',
    'database' => getenv('BAKER_DB_NAME') ?: 'baker_old_app',
    'user' => getenv('BAKER_DB_USER') ?: 'root',
    'password' => getenv('BAKER_DB_PASSWORD') ?: '',
];

$localConfigPath = __DIR__ . '/config.local.php';
if (is_file($localConfigPath)) {
    $localConfig = require $localConfigPath;
    if (is_array($localConfig)) {
        $config = array_merge($config, $localConfig);
    }
}

return $config;