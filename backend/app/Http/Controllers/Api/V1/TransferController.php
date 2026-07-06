<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Wallet;
use App\Models\Transaction;
use App\Models\AuditLog;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class TransferController extends Controller
{
    protected OtpService $otpService;

    /**
     * Inyección del servicio OTP para el manejo del segundo factor.
     */
    public function __construct(OtpService $otpService)
    {
        $this->otpService = $otpService;
    }

    /**
     * REQUERIMIENTO RF-06, RF-07 y RS-05 / POST: Inicializar transferencia (Paso 1)
     */
    public function store(Request $request): JsonResponse
    {
        // RS-05: Validación obligatoria del Header Idempotency-Key
        $idempotencyKey = $request->header('Idempotency-Key');
        if (!$idempotencyKey || !Str::isUuid($idempotencyKey)) {
            return response()->json([
                'success' => false, 
                'message' => 'La cabecera HTTP [Idempotency-Key] es obligatoria y debe ser un UUID válido.'
            ], 400);
        }

        // RS-04: Validación estricta de límites financieros (RF-06)
        $request->validate([
            'destinatario' => ['required', 'string'], // Correo o Teléfono
            'monto' => ['required', 'numeric', 'min:1.00', 'max:5000.00'],
            'descripcion' => ['nullable', 'string', 'max:255']
        ], [
            'monto.min' => 'El monto mínimo por operación es de 1.00 Bs.',
            'monto.max' => 'El monto máximo por operación es de 5,000.00 Bs.',
        ]);

        $user = $request->user();
        $sourceWallet = $user->wallet;
        $monto = (float) $request->monto;

        // Verificar si existe la llave de idempotencia en caché para evitar dobles cobros concurrentes (RS-05)
        if (Cache::has('idempotency_'.$idempotencyKey)) {
            return response()->json([
                'success' => false,
                'message' => 'Solicitud duplicada detectada. La transacción ya se encuentra en procesamiento o fue completada.'
            ], 409);
        }
        Cache::put('idempotency_'.$idempotencyKey, 'processing', now()->addMinutes(5));

        // Buscar el destinatario por correo o por teléfono de forma unificada (RF-06)
        $destinationUser = User::where('email', $request->destinatario)
            ->orWhere('phone', $request->destinatario)
            ->first();

        if (!$destinationUser || $destinationUser->id === $user->id) {
            Cache::forget('idempotency_'.$idempotencyKey);
            return response()->json(['success' => false, 'message' => 'El usuario destinatario es inválido o no existe.'], 422);
        }

        $destinationWallet = $destinationUser->wallet;

        // Validar saldo suficiente inicial antes de bloquear la BD
        if ((float)$sourceWallet->balance < $monto) {
            Cache::forget('idempotency_'.$idempotencyKey);
            return response()->json(['success' => false, 'message' => 'Saldo insuficiente para efectuar la operación.'], 422);
        }

        // Determinar si el requerimiento RF-07 exige validación TOTP por montos mayores a 500 Bs
        $requiresTotp = $monto > 500.00;
        $verificationToken = Str::random(60);

        // Guardar los datos de la transferencia pendiente en caché temporal estructurada por 3 minutos
        $pendingData = [
            'idempotency_key' => $idempotencyKey,
            'source_wallet_id' => $sourceWallet->id,
            'destination_wallet_id' => $destinationWallet->id,
            'amount' => $monto,
            'description' => strip_tags($request->descripcion ?? 'Transferencia electrónica'),
            'requires_totp' => $requiresTotp,
            'user_id' => $user->id
        ];
        Cache::put('pending_transfer_'.$verificationToken, $pendingData, now()->addMinutes(3));

        return response()->json([
            'success' => true,
            'data' => [
                'uuid' => $verificationToken,
                'estado' => 'PENDIENTE_CONFIRMACION',
                'destinatario_nombre' => $destinationUser->name, // RF-07: Mostrar explícitamente el nombre del receptor
                'requiere_totp' => $requiresTotp,
                'expira_en' => 120
            ]
        ], 201);
    }

    /**
     * REQUERIMIENTO RF-06, RF-07 y RS-05 / POST: Confirmar y ejecutar la transferencia (Paso 2 Atómico)
     */
    public function confirm(Request $request, string $uuid): JsonResponse
    {
        $pendingData = Cache::get('pending_transfer_'.$uuid);
        if (!$pendingData) {
            return response()->json(['success' => false, 'message' => 'La orden de transferencia ha expirado o es inválida.'], 404);
        }

        $user = $request->user();
        if ($pendingData['user_id'] !== $user->id) {
            return response()->json(['success' => false, 'message' => 'Operación no autorizada.'], 403);
        }

        // RF-07: Si el monto supera los 500 Bs, exigir obligatoriamente el código OTP de 6 dígitos
        if ($pendingData['requires_totp']) {
            $request->validate(['code' => ['required', 'string', 'size:6']]);
            if (!$this->otpService->verifyCode($user->two_factor_secret, $request->code)) {
                return response()->json(['success' => false, 'message' => 'Código de verificación TOTP inválido.'], 401);
            }
        }

        // RS-05: El bloque maestro transaccional con control de condiciones de carrera (Concurrency Block)
        try {
            $result = DB::transaction(function () use ($pendingData, $user, $request) {
                
                // Aplicar Cláusula FOR UPDATE nativo para bloquear las filas de las billeteras (RS-05)
                $sourceWallet = Wallet::where('id', $pendingData['source_wallet_id'])->lockForUpdate()->first();
                $destinationWallet = Wallet::where('id', $pendingData['destination_wallet_id'])->lockForUpdate()->first();

                $monto = $pendingData['amount'];

                // Doble verificación de seguridad con los datos bloqueados en el motor (Anti-Race Condition)
                if ((float)$sourceWallet->balance < $monto) {
                    throw new \Exception('Saldo insuficiente detectado en el procesamiento de control de concurrencia.');
                }

                // Ejecución del débito y crédito correspondiente
                $sourceWallet->balance -= $monto;
                $sourceWallet->save();

                $destinationWallet->balance += $monto;
                $destinationWallet->save();

                // RF-08: Registrar el movimiento como tipo TRANSFERENCIA
                $transaction = Transaction::create([
                    'idempotency_key' => $pendingData['idempotency_key'],
                    'source_wallet_id' => $sourceWallet->id,
                    'destination_wallet_id' => $destinationWallet->id,
                    'type' => 'TRANSFERENCIA',
                    'status' => 'COMPLETADA',
                    'amount' => $monto,
                    'resulting_balance' => $sourceWallet->balance,
                    'description' => $pendingData['description'],
                ]);

                // RS-09: Trazabilidad inmutable en la bitácora
                AuditLog::create([
                    'user_id' => $user->id,
                    'action' => 'transferencia_enviada',
                    'description' => "Transferencia completada de {$monto} Bs al ID de billetera destino: {$destinationWallet->id}.",
                    'ip_address' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                ]);

                return $transaction;
            });

            // Limpiar los registros de control usados en caché de forma exitosa
            Cache::forget('pending_transfer_'.$uuid);
            Cache::put('idempotency_'.$pendingData['idempotency_key'], 'completed', now()->addDays(1));

            return response()->json([
                'success' => true,
                'message' => 'La transferencia de fondos ha sido procesada de manera exitosa.',
                'data' => [
                    'transaction_id' => $result->id,
                    'monto_enviado' => $result->amount,
                    'saldo_restante' => $result->resulting_balance
                ]
            ], 200);

        } catch (\Exception $e) {
            Cache::forget('idempotency_'.$pendingData['idempotency_key']);
            return response()->json([
                'success' => false,
                'message' => 'Error transaccional crítico interno: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * REQUERIMIENTO RF-08 / GET: Historial de movimientos paginado filtrable por tipo
     */
    public function index(Request $request): JsonResponse
    {
        $wallet = $request->user()->wallet;
        if (!$wallet) {
            return response()->json(['success' => false, 'message' => 'Billetera no encontrada.'], 404);
        }

        // Construcción del query dinámico enlazando parámetros (RS-04)
        $query = Transaction::where(function($q) use ($wallet) {
            $q->where('source_wallet_id', $wallet->id)
              ->orWhere('destination_wallet_id', $wallet->id);
        });

        // Filtrado opcional por tipo (RECARGA o TRANSFERENCIA)
        if ($request->has('type') && in_array($request->type, ['RECARGA', 'TRANSFERENCIA'])) {
            $query->where('type', $request->type);
        }

        // Paginación nativa controlada (10 movimientos por página como estándar seguro)
        $transactions = $query->latest()->paginate(10);

        return response()->json([
            'success' => true,
            'data' => $transactions->items(),
            'meta' => [
                'current_page' => $transactions->currentPage(),
                'last_page' => $transactions->lastPage(),
                'total_items' => $transactions->total(),
                'per_page' => $transactions->perPage()
            ]
        ], 200);
    }
}