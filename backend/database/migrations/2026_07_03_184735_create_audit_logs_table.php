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
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->bigIncrements('id'); // ID secuencial inmutable interno
            
            $table->uuid('user_id')->nullable();
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
            
            $table->string('action', 100); // login_exitoso, login_fallido, transferencia, etc.
            $table->text('description');
            
            // Registro estricto de procedencia del cliente web
            $table->string('ip_address', 45);
            $table->text('user_agent')->nullable();
            
            $table->timestamp('created_at')->useCurrent(); // Fecha inmutable de servidor
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // En producción las bitácoras no se borran, pero agregamos el rollback para desarrollo local
        Schema::dropIfExists('audit_logs');
    }
};