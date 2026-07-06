<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    /**
     * Determinar si el usuario está autorizado para realizar esta solicitud.
     */
    public function authorize(): bool
    {
        return true; // Cualquier usuario anónimo puede intentar autenticarse
    }

    /**
     * Obtener las reglas de validación que se aplican a la solicitud (RS-04).
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ];
    }

    /**
     * Mensajes de error personalizados en español (Guía 2).
     */
    public function messages(): array
    {
        return [
            'email.required' => 'El correo electrónico es obligatorio.',
            'email.email' => 'Ingrese una dirección de correo electrónico válida.',
            'password.required' => 'La contraseña es obligatoria.',
        ];
    }

    /**
     * Sanitizar las entradas para prevenir inyecciones rudimentarias (Guía 2).
     */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => strtolower(strip_tags(trim($this->email))),
        ]);
    }
}