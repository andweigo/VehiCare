<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $email = User::protectedAdminEmail();

        // Never touch an existing admin: seeding again must not reset the live password.
        if (User::where('email', $email)->exists()) {
            return;
        }

        $configured = config('app.admin_initial_password');
        $password = $configured ?: Str::password(20);

        User::create([
            'email' => $email,
            'name' => 'VehiCare Admin',
            'role' => User::ROLE_ADMIN,
            'subscription_plan' => User::SUBSCRIPTION_FREE,
            'vehicle_limit' => User::VEHICLE_LIMIT_FREE,
            'is_active' => true,
            'password' => Hash::make($password),
        ]);

        if (! $configured) {
            $this->command?->warn("Admin account {$email} created. Password (shown once): {$password}");
        }
    }
}
