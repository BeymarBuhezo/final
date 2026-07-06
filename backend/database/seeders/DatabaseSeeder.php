<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Wallet;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. CREACIÓN DEL USUARIO ADMINISTRADOR
        $admin = User::create([
            'name' => 'Administrador SecureWallet',
            'ci' => '1111111',
            'email' => 'admin@securewallet.com',
            'phone' => '71111111',
            'password' => Hash::make('AdminSec2026!'), // Cumple política estricta de contraseñas
            'role' => 'ADMIN',
        ]);
        
        Wallet::create([
            'user_id' => $admin->id,
            'balance' => 0.00,
        ]);

        // 2. CREACIÓN DEL PRIMER USUARIO COMÚN (USER 1)
        $user1 = User::create([
            'name' => 'Juan Pérez López',
            'ci' => '2222222',
            'email' => 'juan@securewallet.com',
            'phone' => '72222222',
            'password' => Hash::make('UserJuan2026!'),
            'role' => 'USER',
        ]);

        Wallet::create([
            'user_id' => $user1->id,
            'balance' => 1500.50, // Saldo inicial simulado para pruebas de transferencia
        ]);

        // 3. CREACIÓN DEL SEGUNDO USUARIO COMÚN (USER 2)
        $user2 = User::create([
            'name' => 'Ana García Mendoza',
            'ci' => '3333333',
            'email' => 'ana@securewallet.com',
            'phone' => '73333333',
            'password' => Hash::make('UserAna2026!'),
            'role' => 'USER',
        ]);

        Wallet::create([
            'user_id' => $user2->id,
            'balance' => 50.00,
        ]);
    }
}