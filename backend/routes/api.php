<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\WalletController;
use App\Http\Controllers\Api\V1\TransferController;
use App\Http\Controllers\Api\V1\AdminController;

/*
|--------------------------------------------------------------------------
| API Routes - SecureWallet V1 (Backend Finalizado)
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->group(function () {
    
    // Endpoints Públicos Generales
    Route::get('/auth/captcha', [AuthController::class, 'getCaptcha']);
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
    Route::post('/auth/mfa/verify', [AuthController::class, 'verifyMfa']);
    
    // Endpoints Protegidos mediante Tokens de Acceso (Sanctum)
    Route::middleware('auth:sanctum')->group(function () {
        
        // Gestión de Seguridad de Doble Factor (MFA)
        Route::post('/auth/mfa/enable', [AuthController::class, 'enableMfa']);
        Route::post('/auth/mfa/confirm', [AuthController::class, 'confirmMfa']);
        Route::post('/auth/logout', [AuthController::class, 'logout']); // RF-10
        
        // Perfil y Datos de Billetera Propios (RF-04)
        Route::get('/me', [WalletController::class, 'me']);
        Route::get('/wallet', [WalletController::class, 'getBalance']);
        
        // Operaciones Financieras Básicas (RF-05)
        Route::post('/wallet/topup', [WalletController::class, 'topUp']);
        
        // Core de Transferencias y Movimientos (RF-06, RF-07, RF-08, RS-05)
        Route::post('/transfers', [TransferController::class, 'store'])->middleware('throttle:10,1');
        Route::post('/transfers/{uuid}/confirm', [TransferController::class, 'confirm']);
        Route::get('/transactions', [TransferController::class, 'index']);
        
        // Panel de Administración Exclusivo (RF-09, RS-02, RS-09)
        Route::get('/admin/users', [AdminController::class, 'indexUsers']);
        Route::patch('/admin/users/{id}/block', [AdminController::class, 'toggleBlockUser']);
        Route::get('/admin/audit-logs', [AdminController::class, 'auditLogs']);
        
    });
});