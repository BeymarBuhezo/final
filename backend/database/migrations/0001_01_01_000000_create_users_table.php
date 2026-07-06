<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // TABLA DE USUARIOS (Con soporte UUID, RBAC y MFA)
        Schema::create('users', function (Blueprint $table) {
            $table->uuid('id')->primary(); // RS-01: Identificador criptográfico
            $table->string('name', 150);
            $table->string('ci', 20)->unique(); // Cédula de Identidad exigida en RF-01
            $table->string('email', 150)->unique();
            $table->string('phone', 20)->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            
            // Requerimiento RS-02: Control de acceso por Roles (RBAC)
            $table->enum('role', ['USER', 'ADMIN'])->default('USER');
            
            // Requerimiento RF-03 / RS-03: Columnas dedicadas a Dos Factores (TOTP)
            $table->string('two_factor_secret')->nullable();
            $table->boolean('two_factor_enabled')->default(false);
            
            // Requerimiento RF-02 / RS-08: Gestión de bloqueos por Fuerza Bruta
            $table->boolean('is_blocked')->default(false);
            $table->timestamp('blocked_until')->nullable();
            $table->integer('login_attempts')->default(0);

            $table->rememberToken();
            $table->timestamps();
            $table->softDeletes(); // Borrado lógico para auditoría e integridad
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        // TABLA DE SESIONES (Corregida de bigint a UUID para prevenir fallos de integridad)
        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->uuid('user_id')->nullable()->index(); // CORREGIDO: uuid() en lugar de foreignId()
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sessions');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('users');
    }
};