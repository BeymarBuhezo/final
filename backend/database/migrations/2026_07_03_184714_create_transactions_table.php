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
        Schema::create('transactions', function (Blueprint $table) {
            $table->uuid('id')->primary(); // RS-01: Identificador inmutable
            
            // Requerimiento RS-05: Control de doble cobro (Clave de Idempotencia)
            $table->string('idempotency_key', 64)->unique()->nullable();
            
            // Origen y destino de los fondos (Nulable en caso de ser una RECARGA externa)
            $table->uuid('source_wallet_id')->nullable();
            $table->foreign('source_wallet_id')->references('id')->on('wallets')->nullOnDelete();
            
            $table->uuid('destination_wallet_id')->nullable();
            $table->foreign('destination_wallet_id')->references('id')->on('wallets')->nullOnDelete();
            
            // Definición de tipos permitidos en el flujo de negocio
            $table->enum('type', ['RECARGA', 'TRANSFERENCIA']);
            $table->enum('status', ['PENDIENTE_CONFIRMACION', 'COMPLETADA', 'FALLIDA'])->default('COMPLETADA');
            
            $table->decimal('amount', 15, 2);
            $table->decimal('resulting_balance', 15, 2); // RF-08: Saldo resultante histórico
            $table->string('description', 255)->nullable();
            
            // Campo de validación temporal para confirmaciones de montos > 500 Bs (RF-07)
            $table->string('totp_verification_token')->nullable();
            $table->timestamp('expires_at')->nullable();
            
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};