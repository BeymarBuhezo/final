<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    /**
     * Determinar si el usuario está autorizado para realizar esta solicitud.
     */
    public function authorize(): bool
    {
        return true; // Cualquier visitante anónimo puede registrarse
    }

    /**
     * Obtener las reglas de validación que se aplican a la solicitud (RS-04 y RS-07).
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:3', 'max:150', 'regex:/^[\p{L}\s\-\.]+$/u'],
            'ci' => ['required', 'string', 'min:5', 'max:20', 'unique:users,ci'],
            'email' => ['required', 'string', 'email:rfc,dns', 'max:150', 'unique:users,email'],
            'phone' => ['required', 'string', 'min:7', 'max:20', 'unique:users,phone', 'regex:/^[0-9+\s\-]+$/'],
            
            // Requerimiento RS-07: Política estricta de contraseñas (mínimo 10 caracteres, mayúscula, minúscula, número, símbolo)
            'password' => [
                'required', 
                'string', 
                Password::min(10)
                    ->mixedCase()
                    ->numbers()
                    ->symbols()
            ],
            
            // Requerimiento RS-08: Validación del CAPTCHA matemático de la API
            'captcha_key' => ['required', 'string'],
            'captcha_answer' => ['required', 'integer'],
        ];
    }

    /**
     * Mensajes de error personalizados en español (Guía 2).
     */
    public function messages(): array
    {
        return [
            'name.required' => 'El nombre completo es obligatorio.',
            'name.regex' => 'El nombre solo puede contener letras y espacios.',
            'ci.required' => 'La Cédula de Identidad (CI) es obligatoria.',
            'ci.unique' => 'Esta Cédula de Identidad ya está registrada en el sistema.',
            'email.required' => 'El correo electrónico es obligatorio.',
            'email.email' => 'El correo electrónico debe tener un formato válido (ejemplo@dominio.com).',
            'email.unique' => 'Este correo electrónico ya se encuentra registrado.',
            'phone.required' => 'El número de teléfono es obligatorio.',
            'phone.unique' => 'Este número de teléfono ya está registrado.',
            'password.required' => 'La contraseña es obligatoria.',
            'password.min' => 'La contraseña debe tener al menos 10 caracteres.',
            'password.mixed' => 'La contraseña debe contener al menos una mayúscula y una minúscula.',
            'password.numbers' => 'La contraseña debe contener al menos un número.',
            'password.symbols' => 'La contraseña debe contener al menos un símbolo especial (@#$!%*?&).',
            'captcha_key.required' => 'La llave de verificación del CAPTCHA es obligatoria.',
            'captcha_answer.required' => 'Debes resolver el CAPTCHA de seguridad para continuar.',
        ];
    }

    /**
     * Sanitizar los datos de entrada antes de que se apliquen las reglas de validación (Guía 2).
     */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'name' => strip_tags(trim($this->name)),
            'ci' => strip_tags(trim($this->ci)),
            'email' => strtolower(strip_tags(trim($this->email))),
            'phone' => strip_tags(trim($this->phone)),
            // El campo password NO se sanitiza ni se modifica para preservar su integridad de caracteres
        ]);
    }
}