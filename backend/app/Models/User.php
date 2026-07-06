<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\Concerns\HasUuids; // <-- 1. IMPORTAR EL TRAIT DE UUIDs

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, HasUuids; // <-- 2. USAR EL TRAIT HasUuids AQUÍ

    protected $primaryKey = 'id'; // <-- 3. ESPECIFICAR LA LLAVE
    public $incrementing = false; // <-- 4. DESACTIVAR EL AUTOINCREMENTO
    protected $keyType = 'string'; // <-- 5. CAMBIAR EL TIPO A STRING

    /**
     * Los atributos que son asignables en masa.
     */
    protected $fillable = [
        'name',
        'ci',
        'email',
        'phone',
        'password',
        'role',
        'is_blocked',
        'blocked_until',
        'login_attempts',
        'two_factor_secret',
        'two_factor_enabled',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'two_factor_secret',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'is_blocked' => 'boolean',
        'two_factor_enabled' => 'boolean',
        'blocked_until' => 'datetime',
    ];

    public function wallet()
    {
        return $this->hasOne(Wallet::class);
    }

    public function auditLogs()
    {
        return $this->hasMany(AuditLog::class);
    }
}