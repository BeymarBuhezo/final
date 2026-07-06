<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    /**
     * Verificar que el usuario tenga rol de administrador de forma estricta (RS-02).
     */
    private function checkAdmin(Request $request)
    {
        if ($request->user()->role !== 'ADMIN') {
            abort(response()->json([
                'success' => false,
                'message' => 'Acceso denegado. No dispone de los privilegios administrativos requeridos.'
            ], 403)); // HTTP 403 Forbidden obligatorio
        }
    }

    /**
     * REQUERIMIENTO RF-09 / GET: Listado general de usuarios registrados en el sistema.
     */
    public function indexUsers(Request $request): JsonResponse
    {
        $this->checkAdmin($request);

        // Retornar listado de usuarios paginado para evitar consumos excesivos de memoria en BD
        $users = User::with('wallet')->latest()->paginate(15);

        return response()->json([
            'success' => true,
            'data' => $users->items(),
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'total' => $users->total()
            ]
        ], 200);
    }

    /**
     * REQUERIMIENTO RF-09 y RS-08 / PATCH: Bloquear o desbloquear manualmente una cuenta de usuario.
     */
    public function toggleBlockUser(Request $request, string $id): JsonResponse
    {
        $this->checkAdmin($request);

        $user = User::findOrFail($id);

        if ($user->id === $request->user()->id) {
            return response()->json([
                'success' => false,
                'message' => 'Operación no válida. Un administrador no puede auto-bloquear su propia cuenta.'
            ], 422);
        }

        // Alternar flag de bloqueo lógico en base de datos
        $user->is_blocked = !$user->is_blocked;
        
        if ($user->is_blocked) {
            $user->blocked_until = now()->addYears(100); // Bloqueo indefinido por el administrador
            $action = 'bloqueo_cuenta_admin';
            $description = "La cuenta del usuario con email {$user->email} fue bloqueada de forma manual por el administrador.";
            $message = 'El usuario ha sido bloqueado exitosamente.';
        } else {
            $user->blocked_until = null;
            $user->login_attempts = 0;
            $action = 'desbloqueo_cuenta_admin';
            $description = "La cuenta del usuario con email {$user->email} fue restablecida y desbloqueada por el administrador.";
            $message = 'El usuario ha sido desbloqueado exitosamente.';
        }

        $user->save();

        // RS-09: Trazabilidad inmutable de la acción del administrador en la bitácora
        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'description' => $description,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => [
                'user_id' => $user->id,
                'is_blocked' => $user->is_blocked
            ]
        ], 200);
    }

    /**
     * REQUERIMIENTO RF-09 y RS-09 / GET: Consultar la bitácora de auditoría inmutable de la plataforma.
     */
    public function auditLogs(Request $request): JsonResponse
    {
        $this->checkAdmin($request);

        // Paginación nativa enlazando parámetros de la bitácora
        $logs = AuditLog::with('user:id,name,email')
            ->orderBy('created_at', 'desc')
            ->paginate(20);

        return response()->json([
            'success' => true,
            'data' => $logs->items(),
            'meta' => [
                'current_page' => $logs->currentPage(),
                'last_page' => $logs->lastPage(),
                'total' => $logs->total()
            ]
        ], 200);
    }
}