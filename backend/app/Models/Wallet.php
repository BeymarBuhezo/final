<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids; // Importar soporte nativo de UUIDs

class Wallet extends Model
{
    use HasFactory, HasUuids; // Activar el generador automático de UUIDs

    protected $primaryKey = 'id'; // Definir la clave primaria explicitamente
    public $incrementing = false; // Desactivar el comportamiento autoincremental entero
    protected $keyType = 'string'; // Establecer que la clave es una cadena/string

    /**
     * Atributos asignables en masa.
     */
    protected $fillable = [
        'user_id',
        'balance',
    ];

    /**
     * Conversión explícita de tipos de datos.
     */
    protected $casts = [
        'balance' => 'decimal:2',
    ];

    /**
     * Relación inversa 1 a 1 con el Usuario dueño de la billetera.
     */
    public function user()
    {
        return $this->belongsTo(User::class);
    }
}