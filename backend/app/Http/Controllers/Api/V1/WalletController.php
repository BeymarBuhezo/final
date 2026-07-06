<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WalletController extends Controller
{
    /**
     * REQUERIMIENTO RF-04 / GET: Obtener datos del perfil del usuario autenticado.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'ci' => $user->ci,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role,
                'two_factor_enabled' => $user->two_factor_enabled,
            ]
        ], 200);
    }

    /**
     * REQUERIMIENTO RF-04 y RS-01 / GET: Obtener saldo actual de la billetera propia.
     */
    public function getBalance(Request $request): JsonResponse
    {
        // RS-01: Se extrae la billetera del usuario autenticado directamente desde el token.
        // Esto previene ataques IDOR/BOLA ya que el cliente no puede pasar un ID ajeno en la URL.
        $wallet = $request->user()->wallet;

        if (!$wallet) {
            return response()->json([
                'success' => false,
                'message' => 'No se encontró una billetera vinculada a este usuario.'
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'wallet_id' => $wallet->id, // UUID Público (RS-01)
                'balance' => $wallet->balance,
                'currency' => 'Bs.'
            ]
        ], 200);
    }

    /**
     * REQUERIMIENTO RF-05 y RS-04 / POST: Recarga de saldo simulada con validación estricta.
     */
    public function topUp(Request $request): JsonResponse
    {
        // RS-04: Validación estricta en línea de tipos, rangos y formatos.
        $request->validate([
            'amount' => ['required', 'numeric', 'min:10.00', 'max:20000.00'],
        ], [
            'amount.required' => 'El monto a recargar es obligatorio.',
            'amount.numeric' => 'El monto debe ser un valor numérico válido.',
            'amount.min' => 'El monto mínimo de recarga es de 10.00 Bs.',
            'amount.max' => 'El monto máximo por recarga simulada es de 20,000.00 Bs.',
        ]);

        $user = $request->user();
        $wallet = $user->wallet;

        if (!$wallet) {
            return response()->json(['success' => false, 'message' => 'Billetera no encontrada.'], 404);
        }

        $amount = (float) $request->amount;

        // RS-05: Uso de transacciones de Base de Datos para asegurar consistencia e integridad
        DB::transaction(function () use ($user, $wallet, $amount, $request) {
            
            // Incrementar saldo de la billetera
            $wallet->balance += $amount;
            $wallet->save();

            // RF-05 y RF-08: Registrar el movimiento histórico como tipo RECARGA
            Transaction::create([
                'source_wallet_id' => null, // No viene de otra billetera, es recarga externa
                'destination_wallet_id' => $wallet->id,
                'type' => 'RECARGA',
                'status' => 'COMPLETADA',
                'amount' => $amount,
                'resulting_balance' => $wallet->balance, // Saldo resultante histórico
                'description' => 'Recarga de saldo simulada en plataforma.',
            ]);

            // RS-09: Trazabilidad inmutable en la bitácora de auditoría
            AuditLog::create([
                'user_id' => $user->id,
                'action' => 'recarga_saldo',
                'description' => "El usuario realizó una recarga exitosa de {$amount} Bs. Nuevo saldo: {$wallet->balance} Bs.",
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        });

        return response()->json([
            'success' => true,
            'message' => 'La recarga de saldo se procesó de forma exitosa.',
            'data' => [
                'wallet_id' => $wallet->id,
                'new_balance' => $wallet->balance,
            ]
        ], 200);
    }
}