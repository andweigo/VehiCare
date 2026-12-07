<?php

namespace App\Support;

class SqlSafe
{
    /**
     * Escape SQL LIKE wildcard characters (%, _, \) so user search input
     * cannot trigger wildcard-flood scans or unexpected pattern matching.
     */
    public static function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $value);
    }

    /**
     * Build a safe contains pattern ("%escaped%") for parameterized LIKE queries.
     */
    public static function likeContains(string $value): string
    {
        return '%' . self::escapeLike(trim($value)) . '%';
    }
}
