<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use App\Models\Wallet;
use App\Models\AuditLog;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class AuthController extends Controller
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
     * Generar un desafío CAPTCHA matemático para el Frontend SPA (RS-08).
     */
    public function getCaptcha(): JsonResponse
    {
        $num1 = rand(1, 9);
        $num2 = rand(1, 9);
        $answer = $num1 + $num2;
        $captchaKey = Str::uuid()->toString();
        
        Cache::put('captcha_'.$captchaKey, $answer, now()->addMinutes(5));

        return response()->json([
            'success' => true,
            'captcha_key' => $captchaKey,
            'question' => "¿Cuánto es {$num1} + {$num2}?",
        ]);
    }

    /**
     * Procesar el registro de un nuevo usuario y su billetera (RF-01, RS-04, RS-08).
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $expectedAnswer = Cache::get('captcha_'.$request->captcha_key);
        if ($expectedAnswer === null || (int)$request->captcha_answer !== (int)$expectedAnswer) {
            return response()->json([
                'success' => false,
                'message' => 'La validación del CAPTCHA falló.',
                'errors' => ['captcha_answer' => ['El código del CAPTCHA es incorrecto.']]
            ], 422);
        }

        Cache::forget('captcha_'.$request->captcha_key);

        $data = DB::transaction(function () use ($request) {
            $user = User::create([
                'name' => $request->name,
                'ci' => $request->ci,
                'email' => $request->email,
                'phone' => $request->phone,
                'password' => Hash::make($request->password), // bcrypt por defecto cost=12 (RS-03)
                'role' => 'USER',
            ]);

            $wallet = Wallet::create([
                'user_id' => $user->id,
                'balance' => 0.00,
            ]);

            AuditLog::create([
                'user_id' => $user->id,
                'action' => 'registro_usuario',
                'description' => "Usuario registrado con CI: {$user->ci}.",
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            $token = $user->createToken('auth_token')->plainTextToken;

            return compact('user', 'wallet', 'token');
        });

        return response()->json([
            'success' => true,
            'message' => 'Cuenta creada exitosamente.',
            'data' => [
                'user' => ['id' => $data['user']->id, 'name' => $data['user']->name, 'email' => $data['user']->email],
                'wallet' => ['id' => $data['wallet']->id, 'balance' => $data['wallet']->balance],
                'access_token' => $data['token'],
                'token_type' => 'Bearer'
            ]
        ], 201);
    }

    /**
     * Procesar el inicio de sesión con control estricto de fuerza bruta (RF-02, RS-03).
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->email)->first();

        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Las credenciales son incorrectas.'], 401);
        }

        if ($user->is_blocked) {
            if ($user->blocked_until && now()->lessThan($user->blocked_until)) {
                $remainingMinutes = ceil(now()->diffInMinutes($user->blocked_until));
                return response()->json([
                    'success' => false,
                    'message' => "Cuenta bloqueada por fuerza bruta. Reintente en {$remainingMinutes} minutos."
                ], 423);
            }
            $user->update(['is_blocked' => false, 'blocked_until' => null, 'login_attempts' => 0]);
        }

        if (!Hash::check($request->password, $user->password)) {
            $attempts = $user->login_attempts + 1;
            $updateData = ['login_attempts' => $attempts];

            if ($attempts >= 5) {
                $updateData['is_blocked'] = true;
                $updateData['blocked_until'] = now()->addMinutes(15);
                $updateData['login_attempts'] = 0;
            }

            $user->update($updateData);

            AuditLog::create([
                'user_id' => $user->id, 
                'action' => 'login_fallido',
                'description' => "Contraseña incorrecta. Intento {$attempts}/5.",
                'ip_address' => $request->ip(), 
                'user_agent' => $request->userAgent(),
            ]);

            return response()->json(['success' => false, 'message' => 'Las credenciales son incorrectas.'], 401);
        }

        // CONTROL DE REQUERIMIENTO RF-03: Interceptar flujo si el MFA/2FA está activo
        if ($user->two_factor_enabled) {
            $mfaTicket = Str::random(60);
            Cache::put('mfa_ticket_'.$mfaTicket, $user->id, now()->addMinutes(3));

            return response()->json([
                'success' => true,
                'requires_mfa' => true,
                'mfa_ticket' => $mfaTicket,
                'message' => 'Se requiere el código de verificación en dos pasos (TOTP).'
            ], 200);
        }

        $user->update(['login_attempts' => 0]);

        AuditLog::create([
            'user_id' => $user->id, 
            'action' => 'login_exitoso', 
            'description' => 'Inicio de sesión directo.',
            'ip_address' => $request->ip(), 
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'success' => true,
            'data' => [
                'user' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role],
                'access_token' => $user->createToken('auth_token')->plainTextToken,
                'token_type' => 'Bearer'
            ]
        ], 200);
    }

    /**
     * REQUERIMIENTO RF-03 / POST: Verificar el código de verificación e iniciar sesión
     */
    public function verifyMfa(Request $request): JsonResponse
    {
        $request->validate([
            'mfa_ticket' => ['required', 'string'],
            'code' => ['required', 'string', 'size:6'],
        ]);

        $userId = Cache::get('mfa_ticket_'.$request->mfa_ticket);
        if (!$userId) {
            return response()->json(['success' => false, 'message' => 'El ticket de verificación ha expirado.'], 401);
        }

        $user = User::findOrFail($userId);

        // Validar el código TOTP proveído con el servicio offline (RF-03)
        if (!$this->otpService->verifyCode($user->two_factor_secret, $request->code)) {
            return response()->json(['success' => false, 'message' => 'Código de verificación OTP inválido.'], 401);
        }

        Cache::forget('mfa_ticket_'.$request->mfa_ticket);
        $user->update(['login_attempts' => 0]);

        AuditLog::create([
            'user_id' => $user->id, 
            'action' => 'login_mfa_exitoso', 
            'description' => 'Inicio de sesión aprobado con MFA.',
            'ip_address' => $request->ip(), 
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'success' => true,
            'data' => [
                'user' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role],
                'access_token' => $user->createToken('auth_token')->plainTextToken,
                'token_type' => 'Bearer'
            ]
        ], 200);
    }

    /**
     * REQUERIMIENTO RF-03 / POST PROTEGER: Generar secreto TOTP y retornar la URI del QR
     */
    public function enableMfa(Request $request): JsonResponse
    {
        $user = $request->user();

        $secret = $this->otpService->generateSecret();
        $user->update(['two_factor_secret' => $secret]);

        $qrCodeUrl = $this->otpService->getQrCodeUrl('SecureWallet', $user->email, $secret);

        return response()->json([
            'success' => true,
            'secret' => $secret,
            'qr_code_url' => $qrCodeUrl,
            'message' => 'Desafío MFA generado. Confirme el código desde su aplicación móvil para activarlo.'
        ]);
    }

    /**
     * POST PROTEGER: Confirmar código OTP para activar el flag definitivamente
     */
    public function confirmMfa(Request $request): JsonResponse
    {
        $request->validate(['code' => ['required', 'string', 'size:6']]);
        $user = $request->user();

        if (!$user->two_factor_secret) {
            return response()->json(['success' => false, 'message' => 'Primero debe inicializar el desafío MFA.'], 400);
        }

        if (!$this->otpService->verifyCode($user->two_factor_secret, $request->code)) {
            return response()->json(['success' => false, 'message' => 'Código de verificación incorrecto. Activación rechazada.'], 401);
        }

        $user->update(['two_factor_enabled' => true]);

        AuditLog::create([
            'user_id' => $user->id, 
            'action' => 'mfa_activado', 
            'description' => 'Autenticación de dos factores habilitada.',
            'ip_address' => $request->ip(), 
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json(['success' => true, 'message' => 'Autenticación de dos factores (2FA) activada correctamente.']);
    }

    /**
     * REQUERIMIENTO RF-10 / POST PROTEGER: Cierre de sesión seguro con revocación física del token (Paso 9.2).
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        // Registrar el cierre de sesión antes de purgar las credenciales para la auditoría (RS-09)
        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'logout_sesion',
            'description' => 'El usuario solicitó el cierre de su sesión activa. Token revocado en el servidor.',
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        // Revocar de forma física el token actual del ciclo de vida del cliente (RF-10)
        $user->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Sesión finalizada exitosamente. El token de acceso ha sido invalidado en el servidor.'
        ], 200);
    }
}