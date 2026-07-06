<?php

namespace App\Services;

class OtpService
{
    /**
     * Generar un secreto aleatorio compatible con Base32 (16 caracteres).
     */
    public function generateSecret(): string
    {
        $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $secret = '';
        for ($i = 0; $i < 16; $i++) {
            $secret .= $chars[rand(0, 31)];
        }
        return $secret;
    }

    /**
     * Verificar si un código proveído coincide con el secreto del usuario (Tolerancia de +-30s).
     */
    public function verifyCode(string $secret, string $code): bool
    {
        $currentTimeSlice = floor(time() / 30);

        // Ventana de tiempo de seguridad: actual, anterior y posterior (Guía 5 window = 1)
        for ($i = -1; $i <= 1; $i++) {
            if ($this->calculateCode($secret, $currentTimeSlice + $i) === $code) {
                return true;
            }
        }
        return false;
    }

    /**
     * Construir la URI para que el frontend SPA pueda generar el código QR de forma segura.
     */
    public function getQrCodeUrl(string $company, string $holder, string $secret): string
    {
        return 'otpauth://totp/' . rawurlencode($company) . ':' . rawurlencode($holder) 
            . '?secret=' . $secret . '&issuer=' . rawurlencode($company);
    }

    /**
     * Algoritmo de cálculo HMAC-SHA1 de TOTP (RFC 6238).
     */
    private function calculateCode(string $secret, int $timeSlice): string
    {
        $secretKey = $this->base32Decode($secret);
        
        // Empacar el tiempo en binario de 8 bytes
        $time = pack('N*', 0) . pack('N*', $timeSlice);
        
        // Calcular el Hash HMAC-SHA1
        $hmac = hash_hmac('sha1', $time, $secretKey, true);
        
        // Truncación dinámica de 4 bytes
        $offset = ord($hmac[19]) & 0xf;
        $hashPart = substr($hmac, $offset, 4);
        
        // Extraer entero de 32 bits
        $value = unpack('N', $hashPart);
        $value = $value[1] & 0x7fffffff;
        
        // Convertir a un código numérico de 6 dígitos
        $modulo = $value % 1000000;
        return str_pad((string)$modulo, 6, '0', STR_PAD_LEFT);
    }

    /**
     * Decodificador Base32 básico para procesar el secreto.
     */
    private function base32Decode(string $base32): string
    {
        $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $map = array_flip(str_split($chars));
        $base32 = strtoupper($base32);
        $binary = '';
        
        foreach (str_split($base32) as $char) {
            if (!isset($map[$char])) continue;
            $binary .= str_pad(decbin($map[$char]), 5, '0', STR_PAD_LEFT);
        }
        
        $bytes = str_split($binary, 8);
        $out = '';
        foreach ($bytes as $byte) {
            if (strlen($byte) < 8) break;
            $out .= chr(bindec($byte));
        }
        return $out;
    }
}