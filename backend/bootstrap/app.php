<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php', // Asegura que las rutas API estén registradas formalmente
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withProviders([
        App\Providers\AppEnvironmentServiceProvider::class,
    ])
    ->withMiddleware(function (Middleware $middleware): void {
        // Habilitar el manejo de peticiones de estado para APIs desacopladas (Sanctum SPA)
        $middleware->statefulApi();

        // Configurar las directivas de CORS globales directamente en el ciclo de vida moderno de Laravel
        $middleware->validateCsrfTokens(except: [
            'api/*', // Exceptuar las rutas de la API de la validación CSRF tradicional de la Web
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*'),
        );
    })->create();