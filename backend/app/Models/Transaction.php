<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Transaction extends Model
{
    use HasUuids;

    protected $fillable = [
        'idempotency_key',
        'source_wallet_id',
        'destination_wallet_id',
        'type',
        'status',
        'amount',
        'resulting_balance',
        'description',
        'totp_verification_token',
        'expires_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'resulting_balance' => 'decimal:2',
        'expires_at' => 'datetime',
    ];

    public function sourceWallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class, 'source_wallet_id');
    }

    public function destinationWallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class, 'destination_wallet_id');
    }
}